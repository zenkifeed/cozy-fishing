using UnityEditor;
using UnityEngine;
using Stillwater.Core;
using Stillwater.UnityLayer;

namespace Stillwater.EditorTools
{
    /// <summary>
    /// Chạy sim ngay trong Editor: menu Stillwater ▸ ...
    /// Không cần dự án console riêng — một toolchain duy nhất.
    /// </summary>
    public static class SimMenu
    {
        // Bốn mốc deck lấy từ deckbuilding_detail.md §1 (bảng tham chiếu).
        static (string, DeckStats)[] Decks() => new (string, DeckStats)[]
        {
            ("khởi đầu", new DeckStats { CatchRate = 10, Luck = 2,  LurePower = 2,  LineStrength = 5,  SpeedPct = 5  }),
            ("giữa game", new DeckStats { CatchRate = 23, Luck = 7,  LurePower = 7,  LineStrength = 12, SpeedPct = 12 }),
            ("cận max",  new DeckStats { CatchRate = 33, Luck = 9,  LurePower = 10, LineStrength = 18, SpeedPct = 20 }),
            ("max",      new DeckStats { CatchRate = 48, Luck = 15, LurePower = 14, LineStrength = 26, SpeedPct = 30 }),
        };

        [MenuItem("Stillwater/Sim ▸ Bảng cửa sổ giật")]
        public static void WindowTable()
        {
            var cfg = ConfigLoader.Load(true);
            Debug.Log(SimRunner.WindowTable(cfg, Decks(), "average"));
        }

        [MenuItem("Stillwater/Sim ▸ Ma trận deck × kỹ năng")]
        public static void Matrix()
        {
            var cfg = ConfigLoader.Load(true);
            Debug.Log(SimRunner.RunMatrix(cfg, Decks(),
                new[] { "clumsy", "average", "skilled" }, 20000));
        }

        [MenuItem("Stillwater/Sim ▸ Sàn cho người chơi lơ đãng")]
        public static void DistractedFloor()
        {
            var cfg = ConfigLoader.Load(true);
            var deck = Decks()[0].Item2;
            var r = SimRunner.Run(cfg, deck, cfg.GetSkill("distracted"), 20000);
            Debug.Log($"[Sàn] người chơi lơ đãng + deck khởi đầu: bắt được {r.CatchRatePct:F0}% " +
                      $"(mục tiêu ≥ 80%) · {r.SecondsPerCast:F1}s mỗi lượt · {r.CoinPerMinute:F0} coin/phút");
        }
    }
}
