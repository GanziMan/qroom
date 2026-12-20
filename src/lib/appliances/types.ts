export const DEVICE_TYPES = [
  "boiler", "thermostat", "air_conditioner", "remote_control", "washing_machine", "dryer",
  "dishwasher", "induction", "cooktop", "oven", "microwave", "water_purifier", "intercom",
  "door_lock", "tv", "set_top_box", "rice_cooker", "vacuum_robot", "air_purifier", "humidifier",
  "router", "gas_valve", "breaker", "heater", "fan", "other", "unknown",
] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const CONTROL_KINDS = ["button", "dial", "display", "switch", "led", "slider", "label", "port", "other"] as const;
export const RISKS = ["safe", "caution", "danger"] as const;

export const GUEST_LANGS = ["en", "ko", "ja", "zh-Hans", "es", "de", "fr", "pt"] as const;
export type GuestLang = (typeof GUEST_LANGS)[number];
