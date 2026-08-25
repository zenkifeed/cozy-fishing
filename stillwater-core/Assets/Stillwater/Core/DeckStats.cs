using System;

namespace Stillwater.Core
{
    /// <summary>
    /// Tổng chỉ số của deck sau khi cộng dồn mọi thẻ trang bị.
    /// Đơn vị: CatchRate / Luck / LurePower / LineStrength = ĐIỂM. Speed = PHẦN TRĂM.
    /// (deckbuilding_detail.md §1 — Catch Rate KHÔNG phải xác suất.)
    /// </summary>
    [Serializable]
    public struct DeckStats
    {
        public int CatchRate;
        public int Luck;
        public int LurePower;
        public int LineStrength;
        public float SpeedPct;

        public static DeckStats operator +(DeckStats a, DeckStats b) => new DeckStats
        {
            CatchRate = a.CatchRate + b.CatchRate,
            Luck = a.Luck + b.Luck,
            LurePower = a.LurePower + b.LurePower,
            LineStrength = a.LineStrength + b.LineStrength,
            SpeedPct = a.SpeedPct + b.SpeedPct
        };

        public override string ToString() =>
            "CR" + CatchRate + " Luck" + Luck + " Lure" + LurePower +
            " Line" + LineStrength + " Spd" + SpeedPct + "%";
    }
}
