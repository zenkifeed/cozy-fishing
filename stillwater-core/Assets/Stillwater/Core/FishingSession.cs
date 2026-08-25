using System;

namespace Stillwater.Core
{
    public enum FishingState
    {
        Idle, Casting, Waiting, Tell, StrikeWindow, Landing, Landed, Escaped
    }

    public enum EscapeReason { None, OutOfAttempts, LineTooWeak, Thrashed }

    /// <summary>Sự kiện để lớp hiển thị bám vào. Core không biết gì về âm thanh/hình ảnh.</summary>
    public sealed class FishingEvents
    {
        public Action OnCast;
        public Action<FishSpec> OnTell;          // hiện bóng cá
        public Action<float> OnWindowOpen;       // tham số: độ rộng cửa sổ (giây)
        public Action<int> OnMiss;               // tham số: số lần đã hụt
        public Action<FishSpec> OnHooked;
        public Action<float, float> OnLandingTick; // progress, tension
        public Action OnThrash;
        public Action<FishSpec> OnLanded;
        public Action<EscapeReason> OnEscaped;
    }

    /// <summary>
    /// Máy trạng thái một lượt câu (spec §2). Thuần logic, tiến bằng Advance(dt).
    /// Unity gọi Advance(Time.deltaTime); sim gọi Advance với bước lớn hoặc nhảy sự kiện.
    /// </summary>
    public sealed class FishingSession
    {
        readonly FishingConfig _cfg;
        readonly FishingCoreConfig _c;
        readonly DeckStats _deck;
        readonly Rng _rng;
        readonly IStrikeInput _input;
        readonly int _maxAttempts;
        readonly FishingEvents _ev;

        float _timer;
        float _window;
        int _missCount;
        bool _holding;

        public FishingState State { get; private set; } = FishingState.Idle;
        public FishSpec CurrentFish { get; private set; }
        public EscapeReason LastEscapeReason { get; private set; }
        public float Progress { get; private set; }
        public float Tension { get; private set; }
        public int ThrashCount { get; private set; }
        public int ConsumableCatchRate { get; set; }

        /// <summary>Tổng thời gian đã trôi của lượt câu — sim dùng để tính cá/phút.</summary>
        public float ElapsedTime { get; private set; }

        public FishingSession(FishingConfig cfg, DeckStats deck, Rng rng,
                              IStrikeInput input, bool tournament = false,
                              FishingEvents events = null)
        {
            _cfg = cfg;
            _c = cfg.fishing_core;
            _deck = deck;
            _rng = rng;
            _input = input;
            _maxAttempts = tournament ? _c.MAX_ATTEMPTS_TOURNAMENT : _c.MAX_ATTEMPTS_FREE;
            _ev = events ?? new FishingEvents();
        }

        public void Cast()
        {
            if (State != FishingState.Idle) return;
            State = FishingState.Casting;
            _timer = _c.CAST_DURATION;
            _missCount = 0;
            Progress = 0f; Tension = 0f; ThrashCount = 0;
            LastEscapeReason = EscapeReason.None;
            _ev.OnCast?.Invoke();
        }

        /// <summary>Người chơi bấm giật. Bấm ngoài cửa sổ = giật non, tính là một lần hụt.</summary>
        public void Tap()
        {
            if (State == FishingState.StrikeWindow) { Hook(); return; }
            if (_c.EARLY_TAP_COUNTS_AS_MISS &&
                (State == FishingState.Waiting || State == FishingState.Tell))
                RegisterMiss();
        }

        /// <summary>Giữ/nhả nút trong giai đoạn kéo cá lớn.</summary>
        public void SetHolding(bool holding) => _holding = holding;

        public void Advance(float dt)
        {
            if (State == FishingState.Idle || State == FishingState.Landed ||
                State == FishingState.Escaped) return;

            ElapsedTime += dt;

            switch (State)
            {
                case FishingState.Casting:
                    if (Tick(dt)) BeginWaiting();
                    break;

                case FishingState.Waiting:
                    if (Tick(dt)) BeginTell();
                    break;

                case FishingState.Tell:
                    if (Tick(dt)) OpenWindow();
                    break;

                case FishingState.StrikeWindow:
                    if (Tick(dt)) RegisterMiss();   // hết cửa sổ mà không bấm
                    break;

                case FishingState.Landing:
                    TickLanding(dt);
                    break;
            }
        }

        // --- các bước ---

        bool Tick(float dt)
        {
            _timer -= dt;
            return _timer <= 0f;
        }

        void BeginWaiting()
        {
            State = FishingState.Waiting;
            float baseWait = FishingFormulas.WaitTime(_c, _deck);
            _timer = baseWait * _rng.Range(_c.WAIT_JITTER_MIN, _c.WAIT_JITTER_MAX);
            CurrentFish = RollFish();
        }

        void BeginTell()
        {
            State = FishingState.Tell;
            _timer = _c.TELL_DURATION;
            _ev.OnTell?.Invoke(CurrentFish);
        }

        void OpenWindow()
        {
            int cr = FishingFormulas.CrTotal(_c, _deck, ConsumableCatchRate);
            _window = FishingFormulas.StrikeWindow(_c, cr, CurrentFish.window_mult, _missCount);
            State = FishingState.StrikeWindow;
            _timer = _window;
            _ev.OnWindowOpen?.Invoke(_window);

            // Input mô phỏng: quyết định ngay, tua nhanh thời gian đúng bằng phản xạ.
            float? reaction = _input.PredictReaction(_window);
            if (reaction.HasValue)
            {
                if (reaction.Value <= _window) { ElapsedTime += reaction.Value; Hook(); }
                else { ElapsedTime += _window; RegisterMiss(); }
            }
        }

        void RegisterMiss()
        {
            _missCount++;
            _ev.OnMiss?.Invoke(_missCount);
            if (_missCount >= _maxAttempts) Escape(EscapeReason.OutOfAttempts);
            else OpenWindow();   // cá còn đó, cửa sổ hẹp lại
        }

        void Hook()
        {
            _ev.OnHooked?.Invoke(CurrentFish);

            if (CurrentFish.weight_class <= 1) { Land(); return; }

            // Gate cứng Line Strength (spec §3.4)
            if (!FishingFormulas.CanLand(_deck, CurrentFish))
            {
                Escape(EscapeReason.LineTooWeak);
                return;
            }

            State = FishingState.Landing;
            Progress = 0f; Tension = 0f; ThrashCount = 0;
        }

        void TickLanding(float dt)
        {
            if (_holding)
            {
                Progress += _c.REEL_BASE * (1f + _deck.SpeedPct / 100f) * dt;
                Tension += FishingFormulas.TensionRate(_c, _deck, CurrentFish) * dt;
            }
            else
            {
                Tension = Math.Max(0f, Tension - _c.TENSION_RECOVER * dt);
            }

            if (Tension >= 100f)
            {
                // Cá quẫy — KHÔNG đứt dây (nguyên tắc không trừng phạt, spec §3.4)
                Progress = Math.Max(0f, Progress - _c.THRASH_PROGRESS_LOSS);
                Tension = 50f;
                ThrashCount++;
                _ev.OnThrash?.Invoke();
                if (ThrashCount >= _c.MAX_THRASH) { Escape(EscapeReason.Thrashed); return; }
            }

            _ev.OnLandingTick?.Invoke(Progress, Tension);
            if (Progress >= 100f) Land();
        }

        void Land()
        {
            State = FishingState.Landed;
            _ev.OnLanded?.Invoke(CurrentFish);
        }

        void Escape(EscapeReason reason)
        {
            State = FishingState.Escaped;
            LastEscapeReason = reason;
            _ev.OnEscaped?.Invoke(reason);
        }

        /// <summary>Roll loài cá. Luck tăng trọng số của các loài hiếm.</summary>
        FishSpec RollFish()
        {
            float total = 0f;
            for (int i = 0; i < _cfg.fish.Length; i++)
                total += Weight(_cfg.fish[i]);

            float r = _rng.NextFloat() * total;
            for (int i = 0; i < _cfg.fish.Length; i++)
            {
                r -= Weight(_cfg.fish[i]);
                if (r <= 0f) return _cfg.fish[i];
            }
            return _cfg.fish[_cfg.fish.Length - 1];
        }

        float Weight(FishSpec f)
            => f.base_weight * (1f + _deck.Luck * f.luck_weight_per_point);
    }
}
