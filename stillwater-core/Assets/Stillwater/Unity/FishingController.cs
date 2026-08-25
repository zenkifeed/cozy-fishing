using UnityEngine;
using Stillwater.Core;

namespace Stillwater.UnityLayer
{
    /// <summary>
    /// Lớp host của Unity: bơm deltaTime và input vào Core, rồi dịch sự kiện của Core
    /// thành âm thanh/hình ảnh/haptic. TUYỆT ĐỐI không đặt công thức cân bằng ở đây.
    /// </summary>
    public class FishingController : MonoBehaviour
    {
        [Header("Deck hiện tại (tạm hard-code để test — sau này lấy từ hệ deck)")]
        public int catchRate = 10;
        public int luck = 2;
        public int lurePower = 2;
        public int lineStrength = 5;
        public float speedPct = 5f;

        [Header("Chế độ")]
        public bool relaxedMode = false;
        public bool tournament = false;
        public int seed = 0;

        FishingSession _session;
        Rng _rng;
        FishingConfig _cfg;

        DeckStats Deck => new DeckStats
        {
            CatchRate = catchRate, Luck = luck, LurePower = lurePower,
            LineStrength = lineStrength, SpeedPct = speedPct
        };

        void Awake()
        {
            _cfg = ConfigLoader.Load();
            _rng = new Rng(seed == 0 ? System.Environment.TickCount : seed);
        }

        void Update()
        {
            if (_session == null || _session.State == FishingState.Idle ||
                _session.State == FishingState.Landed || _session.State == FishingState.Escaped)
            {
                if (GetTapDown()) StartCast();
                return;
            }

            if (GetTapDown()) _session.Tap();
            _session.SetHolding(GetTapHeld());
            _session.Advance(Time.deltaTime);
        }

        void StartCast()
        {
            IStrikeInput input = relaxedMode
                ? (IStrikeInput)new RelaxedStrikeInput(_rng, _cfg.fishing_core)
                : new HumanStrikeInput();

            var events = new FishingEvents
            {
                OnCast        = () => Debug.Log("[câu] thả cần"),
                OnTell        = f  => Debug.Log("[câu] có động tĩnh: " + f.id),
                OnWindowOpen  = w  => { Debug.Log($"[câu] GIẬT! (cửa sổ {w:F2}s)"); Haptic(); },
                OnMiss        = n  => Debug.Log("[câu] hụt lần " + n + " — cá vẫn còn đó"),
                OnHooked      = f  => Debug.Log("[câu] dính rồi: " + f.id),
                OnThrash      = () => Debug.Log("[câu] cá quẫy!"),
                OnLanded      = f  => Debug.Log("[câu] BẮT ĐƯỢC " + f.id),
                OnEscaped     = r  => Debug.Log("[câu] sổng mất (" + Reason(r) + ")")
            };

            _session = new FishingSession(_cfg, Deck, _rng, input, tournament, events);
            _session.Cast();
        }

        static string Reason(EscapeReason r) => r switch
        {
            EscapeReason.LineTooWeak   => "dây quá yếu cho con này",
            EscapeReason.OutOfAttempts => "hết lượt giật",
            EscapeReason.Thrashed      => "cá quẫy quá nhiều",
            _ => "?"
        };

        // Tách input ra hàm riêng để đổi sang Input System mới mà không đụng logic.
        static bool GetTapDown() =>
            Input.GetMouseButtonDown(0) || (Input.touchCount > 0 && Input.GetTouch(0).phase == TouchPhase.Began);

        static bool GetTapHeld() =>
            Input.GetMouseButton(0) || (Input.touchCount > 0 && Input.GetTouch(0).phase == TouchPhase.Stationary);

        static void Haptic()
        {
#if UNITY_IOS || UNITY_ANDROID
            Handheld.Vibrate();
#endif
        }
    }
}
