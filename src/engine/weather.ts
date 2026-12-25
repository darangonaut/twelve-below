import type { GameData } from '@/data';
import { clamp, random } from './random';
import { TICKS_PER_DAY } from './state';
import type { GameState, Weather } from './types';

export function initialWeather(): Weather {
  return {
    storm: 0.2,
    stormDrift: 0,
    anomaly: 0,
    temperature: -35,
    wind: 5,
    visibility: 0.9,
    snow: 0,
    pressure: 990,
    pressureTrend: 0,
  };
}

/** Sezónna teplota na úrovni mora; parabola okolo letného slnovratu. */
export function seasonalTemperature(data: GameData, day: number): number {
  const w = data.balance.weather;
  const span = day < w.midsummerDay ? w.warmingDays : w.coolingDays;
  const x = (day - w.midsummerDay) / span;
  return Math.max(-62, w.midsummerTemp - w.seasonAmplitude * x * x);
}

export function stepWeather(state: GameState, data: GameData): void {
  const w = data.balance.weather;
  const weather = state.weather;
  const kick = (random(state) - 0.5) * 2;
  const chill = (random(state) - 0.5) * 2;

  weather.stormDrift = weather.stormDrift * w.driftDamping + kick * w.stormNoise * 0.35;
  const before = weather.storm;
  weather.storm = clamp(
    before + (w.stormMean - before) * w.stormPull + weather.stormDrift * 0.6,
    0,
    1,
  );
  weather.anomaly = clamp(weather.anomaly * 0.995 + chill * 0.35, -10, 10);

  const day = (state.tick + data.balance.time.startTickOfDay) / TICKS_PER_DAY;
  // Denný chod bez goniometrie: trojuholník s maximom okolo 14:00.
  const hour = (day - Math.floor(day)) * 24;
  const fromPeak = Math.abs(hour - 14);
  const daily = 3 - (Math.min(fromPeak, 24 - fromPeak) / 12) * 6;
  const elevation = state.world.elevation[state.sled.tile]!;
  weather.temperature =
    seasonalTemperature(data, day) -
    elevation * w.lapsePerMeter +
    weather.anomaly +
    daily +
    weather.storm * 5;
  weather.wind = w.calmWind + weather.storm * weather.storm * w.stormWind;
  weather.snow = clamp((weather.storm - 0.35) * 1.6, 0, 1);
  weather.visibility = clamp(1.05 - weather.snow * 0.95 - weather.storm * 0.1, 0.05, 1);

  // Tlak predbieha vietor: hovorí o smere vývoja, nie len o tom, čo už fúka.
  const pressure = 1000 - weather.storm * 45 - weather.stormDrift * 400;
  weather.pressureTrend = weather.pressureTrend * 0.972 + (pressure - weather.pressure);
  weather.pressure = pressure;
}
