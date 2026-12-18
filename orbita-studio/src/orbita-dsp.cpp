// The PX3000 return kernel owns fixed memory. A render quantum never grows it.
namespace {
constexpr int frames = 1024;
constexpr int capacity = 8192;
constexpr double knee = 7.943282347; // +18 dBFS
constexpr double limit = 15.848931925; // +24 dBFS
float wet[2][frames], dry[2][frames], result[2][frames];
float delayLines[2][2][capacity];
double masterAudio[2][frames + 16], masterOutput[2][frames];
double coefficients[8][17];
int cursor;
int silentSamples;
float blend;

double finiteSample(double value) {
    return __builtin_isfinite(value) && __builtin_fabs(value) >= 1e-24 ? value : 0;
}

double safety(double value) {
    const double amplitude = __builtin_fabs(value);
    if (amplitude <= knee) return value;
    // Smooth asymptote. Its derivative is 1 at the start of the knee.
    const double t = (amplitude - knee) / (limit - knee);
    const double magnitude = knee + (limit - knee) * (t / (1 + t));
    return __builtin_copysign(magnitude, value);
}
}

extern "C" {
#define ORBITA_EXPORT(name) __attribute__((export_name(#name)))
ORBITA_EXPORT(input_wet) float* input_wet() { return wet[0]; }
ORBITA_EXPORT(input_dry) float* input_dry() { return dry[0]; }
ORBITA_EXPORT(output_mix) float* output_mix() { return result[0]; }
ORBITA_EXPORT(input_master) double* input_master() { return masterAudio[0]; }
ORBITA_EXPORT(output_master) double* output_master() { return masterOutput[0]; }
ORBITA_EXPORT(master_filter) double* master_filter() { return coefficients[0]; }
ORBITA_EXPORT(is_sleeping) int is_sleeping(int threshold) { return silentSamples >= threshold; }

ORBITA_EXPORT(mix_return) void mix_return(int size, int wetDelay, int dryDelay, float dryAmount, int sleepAfter, float slew) {
    if (size < 0 || size > frames || wetDelay < 0 || dryDelay < 0 ||
        wetDelay >= capacity || dryDelay >= capacity) return;
    bool quiet = true;
    for (int channel = 0; channel < 2 && quiet; ++channel) {
        for (int i = 0; i < size; ++i) {
            if (__builtin_fabs(finiteSample(wet[channel][i])) >= 1e-6 ||
                (dryAmount > 0 && __builtin_fabs(finiteSample(dry[channel][i])) >= 1e-6)) {
                quiet = false;
                break;
            }
        }
    }
    if (quiet && silentSamples >= sleepAfter) {
        for (int channel = 0; channel < 2; ++channel)
            for (int i = 0; i < size; ++i) result[channel][i] = 0;
        blend = dryAmount;
        return;
    }
    silentSamples = quiet ? silentSamples + size : 0;
    for (int i = 0; i < size; ++i) {
        blend += (dryAmount - blend) * slew;
        for (int channel = 0; channel < 2; ++channel) {
            const double w = finiteSample(wet[channel][i]);
            const double d = finiteSample(dry[channel][i]);
            delayLines[0][channel][cursor] = static_cast<float>(w);
            delayLines[1][channel][cursor] = static_cast<float>(d);
            const double alignedWet = delayLines[0][channel][(cursor - wetDelay) & (capacity - 1)];
            const double alignedDry = delayLines[1][channel][(cursor - dryDelay) & (capacity - 1)];
            result[channel][i] = static_cast<float>(safety(alignedWet * (1 - blend) + alignedDry * blend));
        }
        cursor = (cursor + 1) & (capacity - 1);
    }
}

ORBITA_EXPORT(protect_master) void protect_master(int size) {
    if (size < 0 || size > frames) return;
    bool needsOversampling = false;
    for (int channel = 0; channel < 2; ++channel) {
        for (int i = 0; i < size + 16; ++i) {
            const double value = finiteSample(masterAudio[channel][i]);
            masterAudio[channel][i] = value;
            // Conservative bound for the supplied normalized windowed-sinc phases.
            if (__builtin_fabs(value) > knee * .4) needsOversampling = true;
        }
    }
    for (int i = 0; i < size; ++i) {
        double peak = 0;
        if (needsOversampling) {
            for (int phase = 0; phase < 8; ++phase) {
                for (int channel = 0; channel < 2; ++channel) {
                    double value = 0;
                    for (int tap = 0; tap < 17; ++tap)
                        value += masterAudio[channel][i + tap] * coefficients[phase][tap];
                    const double magnitude = __builtin_fabs(value);
                    if (magnitude > peak) peak = magnitude;
                }
            }
        }
        const double gain = peak > knee ? safety(peak) / peak : 1;
        for (int channel = 0; channel < 2; ++channel)
            masterOutput[channel][i] = masterAudio[channel][i + 8] * gain;
    }
}
}
