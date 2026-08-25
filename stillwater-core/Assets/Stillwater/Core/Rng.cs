using System;

namespace Stillwater.Core
{
    /// <summary>
    /// RNG tất định (xorshift128). BẮT BUỘC dùng cái này thay cho UnityEngine.Random:
    /// cùng seed phải cho cùng kết quả, nếu không thì không tái lập được bug và không sim được.
    /// </summary>
    public sealed class Rng
    {
        uint _x, _y, _z, _w;
        double _spareGaussian;
        bool _hasSpare;

        public Rng(int seed)
        {
            unchecked
            {
                uint s = (uint)(seed == 0 ? 0x9E3779B9 : seed);
                _x = s; _y = s * 1812433253u + 1u;
                _z = _y * 1812433253u + 1u; _w = _z * 1812433253u + 1u;
            }
            for (int i = 0; i < 8; i++) NextUInt();
        }

        public uint NextUInt()
        {
            unchecked
            {
                uint t = _x ^ (_x << 11);
                _x = _y; _y = _z; _z = _w;
                _w = _w ^ (_w >> 19) ^ t ^ (t >> 8);
                return _w;
            }
        }

        /// <summary>[0,1)</summary>
        public float NextFloat() => (NextUInt() >> 8) / 16777216f;

        public float Range(float min, float max) => min + (max - min) * NextFloat();

        /// <summary>Phân phối chuẩn (Box-Muller). Dùng cho model phản xạ người chơi.</summary>
        public float NextGaussian(float mean, float stdDev)
        {
            if (_hasSpare) { _hasSpare = false; return (float)(mean + stdDev * _spareGaussian); }
            double u, v, s;
            do
            {
                u = NextFloat() * 2.0 - 1.0;
                v = NextFloat() * 2.0 - 1.0;
                s = u * u + v * v;
            } while (s >= 1.0 || s == 0.0);
            double mul = Math.Sqrt(-2.0 * Math.Log(s) / s);
            _spareGaussian = v * mul;
            _hasSpare = true;
            return (float)(mean + stdDev * u * mul);
        }
    }
}
