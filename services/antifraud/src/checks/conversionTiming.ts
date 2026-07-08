export interface TimingResult {
  suspicious: boolean;
  secondsElapsed: number;
}

export const checkConversionTiming = (
  clickAt: Date,
  conversionAt: Date,
  minSeconds: number,
): TimingResult => {
  const secondsElapsed = (conversionAt.getTime() - clickAt.getTime()) / 1000;
  return {
    suspicious: secondsElapsed < minSeconds,
    secondsElapsed,
  };
};
