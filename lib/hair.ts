import type { Weather } from "./weather";

export type HairCall = { headline: string; detail: string; level: "calm" | "watch" | "high" };

// Plain rules from dew point, rain and wind. Dew point is the best single
// signal for frizz: it measures how much water is in the air, whatever the temperature.
export function hairCall(w: Weather): HairCall {
  const dp = w.now.dewPoint;
  const rain = Math.max(w.today.rainChance, ...w.hours.slice(0, 10).map((h) => h.rainChance));
  const windy = w.now.windMph >= 15;

  let call: HairCall;
  if (dp >= 65) {
    call = {
      headline: "High frizz day",
      detail: "Very humid. A protective or sleek style holds best: braids, a bun or a slicked ponytail.",
      level: "high",
    };
  } else if (dp >= 55) {
    call = {
      headline: "Some frizz",
      detail: "Humid air. Seal with an anti-humidity product or a firm-hold gel before you go out.",
      level: "watch",
    };
  } else if (dp < 35) {
    call = {
      headline: "Dry air",
      detail: "Static and breakage risk. Moisturize and seal the ends; defined styles hold well.",
      level: "watch",
    };
  } else {
    call = {
      headline: "Good hair day",
      detail: "Comfortable air. Most styles, including a fresh press or a twist-out, should hold.",
      level: "calm",
    };
  }
  if (rain >= 50) {
    call.detail += ` Rain is likely (${Math.round(rain)}%), so skip a fresh press or bring a hood.`;
    if (call.level === "calm") call.level = "watch";
  }
  if (windy) call.detail += " Windy, so secure the ends.";
  return call;
}
