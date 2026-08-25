using System;
using System.Text;

namespace Stillwater.Core
{
    public struct SimResult
    {
        public int Casts;
        public int Landed;
        public float TotalTime;
        public float TotalCoin;

        public float CatchRatePct => Casts == 0 ? 0f : 100f * Landed / Casts;
        public float CoinPerMinute => TotalTime <= 0f ? 0f : TotalCoin / TotalTime * 60f;
        public float SecondsPerCast => Casts == 0 ? 0f : TotalTime / Casts;
    }

    /// <summary>
    /// Monte Carlo chạy trên ĐÚNG engine mà game dùng (spec §8).
    /// Không có bản sao công thức nào ở đây — nếu sim và game lệch nhau thì là do config, không do code.
    /// </summary>
    public static class SimRunner
    {
        public static SimResult Run(FishingConfig cfg, DeckStats deck, SkillProfile skill,
                                    int casts = 20000, int seed = 12345, bool tournament = false)
        {
            var rng = new Rng(seed);
            var input = new SimulatedStrikeInput(rng, skill, cfg.fishing_core.R_FLOOR);
            var res = new SimResult();

            for (int i = 0; i < casts; i++)
            {
                var s = new FishingSession(cfg, deck, rng, input, tournament);
                s.Cast();

                // Bước lớn cho pha chờ; bước nhỏ cho pha kéo (cần độ phân giải).
                int guard = 0;
                while (s.State != FishingState.Landed && s.State != FishingState.Escaped)
                {
                    float dt = s.State == FishingState.Landing ? 0.05f : 0.25f;
                    if (s.State == FishingState.Landing) s.SetHolding(ShouldHold(s));
                    s.Advance(dt);
                    if (++guard > 20000) break;   // chống treo nếu config sai
                }

                res.Casts++;
                res.TotalTime += s.ElapsedTime;
                if (s.State == FishingState.Landed)
                {
                    res.Landed++;
                    res.TotalCoin += s.CurrentFish.price;
                }
            }
            return res;
        }

        /// <summary>
        /// Chiến thuật kéo của "người chơi mô phỏng": giữ tới khi tension cao thì nhả.
        /// Ngưỡng 80/40 là giả định — cần calibrate bằng hành vi thật ở playtest.
        /// </summary>
        static bool ShouldHold(FishingSession s) => s.Tension < 80f;

        /// <summary>Ma trận deck × kỹ năng — trả lời câu hỏi §8.1 "deck có lấn át kỹ năng không".</summary>
        public static string RunMatrix(FishingConfig cfg,
                                       (string name, DeckStats deck)[] decks,
                                       string[] skillIds,
                                       int casts = 20000, int seed = 12345)
        {
            var sb = new StringBuilder();
            sb.AppendLine("=== MA TRẬN DECK × KỸ NĂNG (Coin/phút) ===");
            sb.Append("kỹ năng \\ deck".PadRight(16));
            foreach (var d in decks) sb.Append(d.name.PadLeft(14));
            sb.AppendLine();

            var first = new float[decks.Length];
            var last = new float[decks.Length];

            for (int si = 0; si < skillIds.Length; si++)
            {
                var skill = cfg.GetSkill(skillIds[si]);
                sb.Append(skillIds[si].PadRight(16));
                for (int di = 0; di < decks.Length; di++)
                {
                    var r = Run(cfg, decks[di].deck, skill, casts, seed + di * 31 + si * 7);
                    sb.Append(r.CoinPerMinute.ToString("F0").PadLeft(14));
                    if (si == 0) first[di] = r.CoinPerMinute;
                    if (si == skillIds.Length - 1) last[di] = r.CoinPerMinute;
                }
                sb.AppendLine();
            }

            int lastIdx = decks.Length - 1;
            float deckSwing = first[0] <= 0f ? 0f : first[lastIdx] / first[0];
            float skillSwing = first[lastIdx] <= 0f ? 0f : last[lastIdx] / first[lastIdx];
            sb.AppendLine();
            sb.AppendLine("Biên độ DECK  (deck đầu → deck cuối, cùng kỹ năng yếu nhất): x" + deckSwing.ToString("F1"));
            sb.AppendLine("Biên độ KỸ NĂNG (yếu → mạnh, cùng deck cuối):               x" + skillSwing.ToString("F1"));
            sb.AppendLine(deckSwing >= skillSwing * 3f
                ? "✔ ĐẠT §1.1 — deck lấn át kỹ năng ít nhất 3 lần."
                : "✘ KHÔNG ĐẠT §1.1 — xem lại Lure Power / Luck / line_req, đừng chỉnh W_MIN/W_MAX.");
            return sb.ToString();
        }

        /// <summary>Bảng cửa sổ giật + xác suất trúng lý thuyết (đối chiếu với spec §3.2, §3.3).</summary>
        public static string WindowTable(FishingConfig cfg, (string name, DeckStats deck)[] decks, string skillId)
        {
            var c = cfg.fishing_core;
            var sk = cfg.GetSkill(skillId);
            var sb = new StringBuilder();
            sb.AppendLine("=== CỬA SỔ GIẬT (giây) — p1 = xác suất trúng lần đầu, skill=" + skillId + " ===");
            sb.Append("deck".PadRight(14)).Append("CR".PadLeft(5));
            foreach (var f in cfg.fish) sb.Append((f.id).PadLeft(16));
            sb.AppendLine();

            foreach (var d in decks)
            {
                int cr = FishingFormulas.CrTotal(c, d.deck);
                sb.Append(d.name.PadRight(14)).Append(cr.ToString().PadLeft(5));
                foreach (var f in cfg.fish)
                {
                    float w = FishingFormulas.StrikeWindow(c, cr, f.window_mult, 0);
                    float p = FishingFormulas.HitProbability(w, sk.mu_r, sk.sigma_r);
                    sb.Append((w.ToString("F2") + "s/" + (p * 100f).ToString("F0") + "%").PadLeft(16));
                }
                sb.AppendLine();
            }
            return sb.ToString();
        }
    }
}
