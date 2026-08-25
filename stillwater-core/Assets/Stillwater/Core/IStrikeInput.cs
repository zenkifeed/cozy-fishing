using System;

namespace Stillwater.Core
{
    /// <summary>
    /// Điểm mấu chốt của kiến trúc "một engine": cả người chơi thật, chế độ Relaxed
    /// và sim Monte Carlo đều đi qua interface này. Session không biết ai đang bấm.
    /// </summary>
    public interface IStrikeInput
    {
        /// <summary>
        /// Gọi khi cửa sổ giật vừa mở.
        /// Trả về thời gian phản ứng (giây) nếu là input mô phỏng — session sẽ tua nhanh.
        /// Trả về null nếu là người chơi thật — session sẽ chờ FishingSession.Tap().
        /// </summary>
        float? PredictReaction(float windowSeconds);
    }

    /// <summary>Người chơi thật: session chờ Tap().</summary>
    public sealed class HumanStrikeInput : IStrikeInput
    {
        public float? PredictReaction(float windowSeconds) => null;
    }

    /// <summary>
    /// Người chơi mô phỏng (spec §3.3). Dùng cho Monte Carlo.
    /// reaction = max(R_FLOOR, Normal(mu_r, sigma_r))
    /// </summary>
    public sealed class SimulatedStrikeInput : IStrikeInput
    {
        readonly Rng _rng;
        readonly float _mu, _sigma, _floor;

        public SimulatedStrikeInput(Rng rng, SkillProfile profile, float rFloor)
        {
            _rng = rng; _mu = profile.mu_r; _sigma = profile.sigma_r; _floor = rFloor;
        }

        public float? PredictReaction(float windowSeconds)
            => Math.Max(_floor, _rng.NextGaussian(_mu, _sigma));
    }

    /// <summary>
    /// Chế độ Relaxed (spec §3.6): game tự giật hộ, dùng thông số của người chơi
    /// trung bình. Không thiệt, không lợi — cùng công thức, chỉ khác nguồn input.
    /// </summary>
    public sealed class RelaxedStrikeInput : IStrikeInput
    {
        readonly Rng _rng;
        readonly FishingCoreConfig _c;

        public RelaxedStrikeInput(Rng rng, FishingCoreConfig c) { _rng = rng; _c = c; }

        public float? PredictReaction(float windowSeconds)
            => Math.Max(_c.R_FLOOR, _rng.NextGaussian(_c.RELAXED_MU_REF, _c.RELAXED_SIGMA_REF));
    }
}
