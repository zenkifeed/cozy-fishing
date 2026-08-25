using System;

namespace Stillwater.Core
{
    /// <summary>
    /// Toàn bộ công thức của spec_fishing_onetap.md §3. Hàm thuần, không giữ trạng thái —
    /// nhờ vậy unit-test được từng cái một mà không cần dựng cả session.
    /// </summary>
    public static class FishingFormulas
    {
        /// <summary>§3.1 — thời gian chờ cá cắn, TRƯỚC khi nhân jitter.</summary>
        public static float WaitTime(FishingCoreConfig c, DeckStats deck)
        {
            float denom = (1f + deck.LurePower * c.K_LURE) * (1f + deck.SpeedPct / 100f);
            return Clamp(c.T_BASE / denom, c.T_WAIT_MIN, c.T_WAIT_MAX);
        }

        /// <summary>§3.2 — Catch Rate từ deck, đã áp trần deck.</summary>
        public static int CrDeck(FishingCoreConfig c, DeckStats deck)
            => Math.Min(c.CR_BASE + deck.CatchRate, c.CR_CAP_DECK);

        /// <summary>§3.2 — Catch Rate tổng, cho phép consumable vượt trần deck tới CR_CAP_TOTAL.</summary>
        public static int CrTotal(FishingCoreConfig c, DeckStats deck, int consumableCatchRate = 0)
            => Math.Min(CrDeck(c, deck) + consumableCatchRate, c.CR_CAP_TOTAL);

        /// <summary>
        /// §3.2 — độ rộng cửa sổ giật (giây).
        /// LƯU Ý: mẫu số là CR_CAP_DECK, không phải CR_CAP_TOTAL — nhờ vậy consumable
        /// vượt trần deck thì cửa sổ nở tiếp thay vì bị ép về cùng một giá trị.
        /// </summary>
        public static float StrikeWindow(FishingCoreConfig c, int crTotal, float windowMult, int missCount)
        {
            float raw = c.W_MIN + (c.W_MAX - c.W_MIN) * ((float)crTotal / c.CR_CAP_DECK);
            float shrink = (float)Math.Pow(c.RETRY_SHRINK, missCount);
            return Clamp(raw * windowMult * shrink, c.W_HARD_MIN, c.W_HARD_MAX);
        }

        /// <summary>§3.4 — gate cứng Line Strength. True = kéo nổi.</summary>
        public static bool CanLand(DeckStats deck, FishSpec fish) => deck.LineStrength >= fish.line_req;

        /// <summary>
        /// §3.3 — xác suất giật trúng của một người chơi mô phỏng.
        /// CHỈ dùng cho phân tích/báo cáo. Trong game, kết quả đến từ input thật
        /// hoặc từ mẫu ngẫu nhiên của SimulatedStrikeInput — không gọi hàm này.
        /// </summary>
        public static float HitProbability(float window, float muR, float sigmaR)
            => NormalCdf((window - muR) / sigmaR);

        /// <summary>§3.4 — tốc độ tăng tension khi đang giữ nút.</summary>
        public static float TensionRate(FishingCoreConfig c, DeckStats deck, FishSpec fish)
            => Math.Max(0f, fish.pull_power - deck.LineStrength * c.K_LINE);

        // --- tiện ích ---

        public static float Clamp(float v, float min, float max)
            => v < min ? min : (v > max ? max : v);

        /// <summary>Xấp xỉ Abramowitz-Stegun 7.1.26, sai số &lt; 1.5e-7.</summary>
        public static float NormalCdf(float z)
        {
            double x = z / Math.Sqrt(2.0);
            int sign = x < 0 ? -1 : 1;
            x = Math.Abs(x);
            double t = 1.0 / (1.0 + 0.3275911 * x);
            double y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741)
                        * t - 0.284496736) * t + 0.254829592) * t * Math.Exp(-x * x);
            return (float)(0.5 * (1.0 + sign * y));
        }
    }
}
