using System;

namespace Stillwater.Core
{
    /// <summary>
    /// Toàn bộ hằng số cân bằng. Không hard-code số ở bất kỳ đâu khác.
    /// Dùng public field + [Serializable] để Unity JsonUtility đọc được,
    /// nhưng bản thân class KHÔNG tham chiếu UnityEngine.
    /// </summary>
    [Serializable]
    public class FishingCoreConfig
    {
        // --- Chờ cá cắn (spec §3.1) ---
        public float T_BASE = 8.0f;
        public float K_LURE = 0.05f;
        public float T_WAIT_MIN = 2.5f;
        public float T_WAIT_MAX = 12.0f;
        public float WAIT_JITTER_MIN = 0.85f;
        public float WAIT_JITTER_MAX = 1.15f;
        public float TELL_DURATION = 0.6f;
        public float CAST_DURATION = 0.8f;

        // --- Cửa sổ giật (spec §3.2) ---
        public int CR_BASE = 45;
        public int CR_CAP_DECK = 95;
        public int CR_CAP_TOTAL = 115;
        public float W_MIN = 0.15f;
        public float W_MAX = 0.70f;
        public float W_HARD_MIN = 0.12f;
        public float W_HARD_MAX = 1.00f;

        // --- Lần thử lại (spec §3.2) ---
        public int MAX_ATTEMPTS_FREE = 3;
        public int MAX_ATTEMPTS_TOURNAMENT = 2;
        public float RETRY_SHRINK = 0.85f;
        public bool EARLY_TAP_COUNTS_AS_MISS = true;

        // --- Kéo cá lớn (spec §3.4) ---
        public float REEL_BASE = 22f;
        public float K_LINE = 1.5f;
        public float TENSION_RECOVER = 35f;
        public int MAX_THRASH = 3;
        public float THRASH_PROGRESS_LOSS = 25f;

        // --- Model phản xạ (spec §3.3) ---
        public float R_FLOOR = 0.15f;
        public float RELAXED_MU_REF = 0.28f;
        public float RELAXED_SIGMA_REF = 0.22f;
    }

    [Serializable]
    public class FishSpec
    {
        public string id;
        public float window_mult = 1f;
        public int weight_class = 1;
        public int line_req = 0;
        public float pull_power = 0f;

        /// <summary>Trọng số cơ bản trong bảng roll cá.</summary>
        public float base_weight = 1f;

        /// <summary>Mỗi điểm Luck cộng thêm bao nhiêu phần trọng số. 0 = Luck không ảnh hưởng loài này.</summary>
        public float luck_weight_per_point = 0f;

        /// <summary>Giá bán (Coin) — dùng cho sim economy.</summary>
        public float price = 0f;
    }

    [Serializable]
    public class SkillProfile
    {
        public string id;
        public float mu_r = 0.28f;
        public float sigma_r = 0.22f;
    }

    [Serializable]
    public class FishingConfig
    {
        public FishingCoreConfig fishing_core = new FishingCoreConfig();
        public FishSpec[] fish = new FishSpec[0];
        public SkillProfile[] sim_skill_profiles = new SkillProfile[0];

        public FishSpec GetFish(string id)
        {
            for (int i = 0; i < fish.Length; i++)
                if (fish[i].id == id) return fish[i];
            throw new ArgumentException("Không tìm thấy loài cá: " + id);
        }

        public SkillProfile GetSkill(string id)
        {
            for (int i = 0; i < sim_skill_profiles.Length; i++)
                if (sim_skill_profiles[i].id == id) return sim_skill_profiles[i];
            throw new ArgumentException("Không tìm thấy skill profile: " + id);
        }
    }
}
