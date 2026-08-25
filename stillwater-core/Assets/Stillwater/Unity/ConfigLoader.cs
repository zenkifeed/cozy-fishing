using System.IO;
using UnityEngine;
using Stillwater.Core;

namespace Stillwater.UnityLayer
{
    /// <summary>
    /// Cầu nối duy nhất giữa file JSON và Core. Core không biết Unity tồn tại.
    /// JsonUtility đọc được vì mọi class config đều là [Serializable] + public field.
    /// </summary>
    public static class ConfigLoader
    {
        public const string FileName = "fishing_config.json";
        static FishingConfig _cached;

        public static FishingConfig Load(bool forceReload = false)
        {
            if (_cached != null && !forceReload) return _cached;

            string path = Path.Combine(Application.streamingAssetsPath, FileName);
            if (!File.Exists(path))
            {
                Debug.LogError("[Stillwater] Không tìm thấy config: " + path);
                _cached = new FishingConfig();
                return _cached;
            }

            _cached = JsonUtility.FromJson<FishingConfig>(File.ReadAllText(path));
            return _cached;
        }
    }
}
