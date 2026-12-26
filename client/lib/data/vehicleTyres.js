/* Popular Indian 2-wheeler & 4-wheeler tyre specifications for the smart vehicle finder.
 * Always remind customers to confirm exact variant/sidewall markings before fitting. */

export const VEHICLE_TYRE_SPECS = [
  // --- Bikes & Scooters ---
  {
    id: "hero-splendor-plus",
    vehicleType: "Bike / scooter",
    make: "Hero",
    model: "Splendor Plus",
    aliases: ["hero splendor", "splendor", "splendor+", "splendor plus", "hero splendor+"],
    category: "Commuter Motorcycle",
    tyreType: "Tubeless / Tube-type",
    rimSize: "18 inch",
    loadSpeedRating: "47P / 54P",
    frontTyre: {
      size: "80/100-18",
      searchSize: "80/100 R18",
      pressure: "25 PSI (Solo) · 25 PSI (Pillion)",
      notes: "80 mm width, 100 aspect ratio, 18-inch rim. Focused on steering stability and wet braking.",
    },
    rearTyre: {
      size: "80/100-18",
      searchSize: "80/100 R18",
      pressure: "32 PSI (Solo) · 36 PSI (Pillion)",
      notes: "80/100-18 rear fitment (some variants also run 2.75-18). Built for mileage and daily city load.",
    },
    notes: "Hero Splendor Plus uses 80/100-18 on both front and rear wheels. Check your sidewall for tubeless (TL) or tube-type (TT) rim compatibility.",
  },
  {
    id: "hero-super-splendor",
    vehicleType: "Bike / scooter",
    make: "Hero",
    model: "Super Splendor",
    aliases: ["super splendor", "hero super splendor"],
    category: "125cc Commuter",
    tyreType: "Tubeless",
    rimSize: "18 inch",
    loadSpeedRating: "47P / 54P",
    frontTyre: {
      size: "80/100-18",
      searchSize: "80/100 R18",
      pressure: "25 PSI",
      notes: "Front commuter grip and straight-line stability.",
    },
    rearTyre: {
      size: "90/90-18",
      searchSize: "90/90 R18",
      pressure: "33 PSI (Solo) · 36 PSI (Pillion)",
      notes: "Slightly wider rear section for extra 125cc torque and pillion load.",
    },
    notes: "Older drum variants may use 80/100-18 rear; newer disc/canvas variants use 90/90-18 rear.",
  },
  {
    id: "hero-hf-deluxe",
    vehicleType: "Bike / scooter",
    make: "Hero",
    model: "HF Deluxe",
    aliases: ["hf deluxe", "hero hf deluxe", "cd deluxe"],
    category: "Commuter Motorcycle",
    tyreType: "Tube-type / Tubeless",
    rimSize: "18 inch",
    loadSpeedRating: "47P / 54P",
    frontTyre: { size: "80/100-18", searchSize: "80/100 R18", pressure: "25 PSI", notes: "Standard 18-inch front." },
    rearTyre: { size: "80/100-18", searchSize: "80/100 R18", pressure: "32–36 PSI", notes: "High-mileage rear compound." },
    notes: "Spoke-wheel variants require a tube; alloy-wheel variants support tubeless tyres.",
  },
  {
    id: "honda-activa-6g",
    vehicleType: "Bike / scooter",
    make: "Honda",
    model: "Activa 6G",
    aliases: ["activa", "honda activa", "activa 6g", "activa 5g", "activa 125"],
    category: "Gearless Scooter",
    tyreType: "Tubeless",
    rimSize: "12 inch (Front) / 10 inch (Rear)",
    loadSpeedRating: "54J / 51J",
    frontTyre: {
      size: "90/90-12",
      searchSize: "90/90 R12",
      pressure: "22 PSI",
      notes: "Larger 12-inch front wheel improves pothole absorption and front grip.",
    },
    rearTyre: {
      size: "90/100-10",
      searchSize: "90/100 R10",
      pressure: "29 PSI (Solo) · 36 PSI (Pillion)",
      notes: "10-inch rear wheel for torque and compact under-seat packaging.",
    },
    notes: "Activa 3G/4G/5G use 90/100-10 on both ends; Activa 6G & 125 use 90/90-12 front and 90/100-10 rear.",
  },
  {
    id: "honda-shine",
    vehicleType: "Bike / scooter",
    make: "Honda",
    model: "CB Shine / SP 125",
    aliases: ["honda shine", "shine", "cb shine", "sp 125", "honda sp 125"],
    category: "125cc Commuter",
    tyreType: "Tubeless",
    rimSize: "18 inch",
    loadSpeedRating: "47P / 54P",
    frontTyre: { size: "80/100-18", searchSize: "80/100 R18", pressure: "25 PSI", notes: "Balanced front profile." },
    rearTyre: { size: "80/100-18", searchSize: "80/100 R18", pressure: "29–33 PSI", notes: "SP 125 also supports 100/80-18 rear on newer trims." },
    notes: "Check whether your rear is 80/100-18 or 100/80-18 (BS6 SP 125).",
  },
  {
    id: "tvs-jupiter",
    vehicleType: "Bike / scooter",
    make: "TVS",
    model: "Jupiter",
    aliases: ["tvs jupiter", "jupiter", "jupiter 125"],
    category: "Gearless Scooter",
    tyreType: "Tubeless",
    rimSize: "12 inch",
    loadSpeedRating: "54J",
    frontTyre: { size: "90/90-12", searchSize: "90/90 R12", pressure: "24 PSI", notes: "12-inch front tubeless." },
    rearTyre: { size: "90/90-12", searchSize: "90/90 R12", pressure: "32 PSI", notes: "12-inch rear tubeless." },
    notes: "TVS Jupiter uses identical 90/90-12 tubeless tyres on both front and rear.",
  },
  {
    id: "suzuki-access-125",
    vehicleType: "Bike / scooter",
    make: "Suzuki",
    model: "Access 125",
    aliases: ["access 125", "suzuki access", "access"],
    category: "125cc Scooter",
    tyreType: "Tubeless",
    rimSize: "12 inch (Front) / 10 inch (Rear)",
    loadSpeedRating: "54J / 51J",
    frontTyre: { size: "90/90-12", searchSize: "90/90 R12", pressure: "22 PSI", notes: "12-inch front wheel." },
    rearTyre: { size: "90/100-10", searchSize: "90/100 R10", pressure: "29–36 PSI", notes: "10-inch rear wheel." },
    notes: "Standard tubeless setup across BS4 and BS6 Access 125 models.",
  },
  {
    id: "bajaj-pulsar-150",
    vehicleType: "Bike / scooter",
    make: "Bajaj",
    model: "Pulsar 150",
    aliases: ["pulsar", "bajaj pulsar", "pulsar 150", "pulsar 125"],
    category: "150cc Street",
    tyreType: "Tubeless",
    rimSize: "17 inch",
    loadSpeedRating: "46P / 52P",
    frontTyre: { size: "80/100-17", searchSize: "80/100 R17", pressure: "25 PSI", notes: "17-inch front; twin-disc uses 90/90-17." },
    rearTyre: { size: "100/90-17", searchSize: "100/90 R17", pressure: "28–32 PSI", notes: "Twin-disc variant uses wider 120/80-17 rear." },
    notes: "Single-disc Pulsar 150 runs 80/100-17 (F) & 100/90-17 (R); Twin-disc runs 90/90-17 (F) & 120/80-17 (R).",
  },
  {
    id: "tvs-apache-rtr-160",
    vehicleType: "Bike / scooter",
    make: "TVS",
    model: "Apache RTR 160",
    aliases: ["apache", "tvs apache", "apache rtr 160", "rtr 160"],
    category: "Performance Street",
    tyreType: "Tubeless",
    rimSize: "17 inch",
    loadSpeedRating: "49P / 55P",
    frontTyre: { size: "90/90-17", searchSize: "90/90 R17", pressure: "25 PSI", notes: "High-grip front cornering profile." },
    rearTyre: { size: "110/80-17", searchSize: "110/80 R17", pressure: "28–32 PSI", notes: "4V variant uses 130/70-17 rear." },
    notes: "2V uses 110/80-17 rear; 4V uses 130/70-17 radial/bias rear.",
  },
  {
    id: "royal-enfield-classic-350",
    vehicleType: "Bike / scooter",
    make: "Royal Enfield",
    model: "Classic 350",
    aliases: ["classic 350", "royal enfield", "bullet", "royal enfield classic 350"],
    category: "Cruiser Motorcycle",
    tyreType: "Tube-type / Tubeless (Alloy)",
    rimSize: "19 inch (Front) / 18 inch (Rear)",
    loadSpeedRating: "57P / 61P",
    frontTyre: { size: "100/90-19", searchSize: "100/90 R19", pressure: "22 PSI", notes: "19-inch front for highway stability." },
    rearTyre: { size: "120/80-18", searchSize: "120/80 R18", pressure: "32–36 PSI", notes: "Heavy-duty rear for cruiser torque." },
    notes: "Older spoked Classic 350 models use 90/90-19 (F) & 110/90-18 (R). J-series Reborn uses 100/90-19 & 120/80-18.",
  },

  // --- Cars & SUVs ---
  {
    id: "maruti-swift",
    vehicleType: "Car / SUV",
    make: "Maruti Suzuki",
    model: "Swift",
    aliases: ["swift", "maruti swift", "maruti suzuki swift"],
    category: "Hatchback",
    tyreType: "Tubeless Radial",
    rimSize: "14 / 15 inch",
    loadSpeedRating: "84T / 88H",
    frontLeft: { size: "185/65 R15", pressure: "32 PSI" },
    frontRight: { size: "185/65 R15", pressure: "32 PSI" },
    rearLeft: { size: "185/65 R15", pressure: "32 PSI" },
    rearRight: { size: "185/65 R15", pressure: "32 PSI" },
    spareTyre: "165/80 R14 (LXi) or 185/65 R15",
    notes: "Base LXi/VXi trims often run 165/80 R14; ZXi/ZXi+ run 185/65 R15. Rotate tyres every 8,000–10,000 km.",
  },
  {
    id: "maruti-baleno",
    vehicleType: "Car / SUV",
    make: "Maruti Suzuki",
    model: "Baleno",
    aliases: ["baleno", "maruti baleno", "maruti suzuki baleno"],
    category: "Premium Hatchback",
    tyreType: "Tubeless Radial",
    rimSize: "15 / 16 inch",
    loadSpeedRating: "88H",
    frontLeft: { size: "195/55 R16", pressure: "29–32 PSI" },
    frontRight: { size: "195/55 R16", pressure: "29–32 PSI" },
    rearLeft: { size: "195/55 R16", pressure: "29–32 PSI" },
    rearRight: { size: "195/55 R16", pressure: "29–32 PSI" },
    spareTyre: "185/65 R15",
    notes: "Sigma/Delta trims use 185/65 R15; Zeta/Alpha trims use 195/55 R16.",
  },
  {
    id: "maruti-wagonr",
    vehicleType: "Car / SUV",
    make: "Maruti Suzuki",
    model: "WagonR",
    aliases: ["wagonr", "wagon r", "maruti wagonr"],
    category: "Tallboy Hatchback",
    tyreType: "Tubeless Radial",
    rimSize: "13 / 14 inch",
    loadSpeedRating: "79T / 81T",
    frontLeft: { size: "165/70 R14", pressure: "33 PSI" },
    frontRight: { size: "165/70 R14", pressure: "33 PSI" },
    rearLeft: { size: "165/70 R14", pressure: "33 PSI" },
    rearRight: { size: "165/70 R14", pressure: "33 PSI" },
    spareTyre: "155/80 R13",
    notes: "1.0L base trims run 155/80 R13; 1.2L VXi/ZXi run 165/70 R14.",
  },
  {
    id: "maruti-brezza",
    vehicleType: "Car / SUV",
    make: "Maruti Suzuki",
    model: "Brezza",
    aliases: ["brezza", "vitara brezza", "maruti brezza"],
    category: "Compact SUV",
    tyreType: "Tubeless Radial",
    rimSize: "16 inch",
    loadSpeedRating: "95H",
    frontLeft: { size: "215/60 R16", pressure: "33 PSI" },
    frontRight: { size: "215/60 R16", pressure: "33 PSI" },
    rearLeft: { size: "215/60 R16", pressure: "33 PSI" },
    rearRight: { size: "215/60 R16", pressure: "33 PSI" },
    spareTyre: "215/60 R16",
    notes: "All Brezza trims run 215/60 R16 tyres with 16-inch rims.",
  },
  {
    id: "maruti-ertiga",
    vehicleType: "Car / SUV",
    make: "Maruti Suzuki",
    model: "Ertiga",
    aliases: ["ertiga", "maruti ertiga", "xl6"],
    category: "MPV",
    tyreType: "Tubeless Radial",
    rimSize: "15 inch",
    loadSpeedRating: "88H",
    frontLeft: { size: "185/65 R15", pressure: "32 PSI" },
    frontRight: { size: "185/65 R15", pressure: "32 PSI" },
    rearLeft: { size: "185/65 R15", pressure: "35 PSI (Full load)" },
    rearRight: { size: "185/65 R15", pressure: "35 PSI (Full load)" },
    spareTyre: "185/65 R15",
    notes: "Increase rear pressure to 35–38 PSI when carrying 6–7 passengers.",
  },
  {
    id: "hyundai-creta",
    vehicleType: "Car / SUV",
    make: "Hyundai",
    model: "Creta",
    aliases: ["creta", "hyundai creta"],
    category: "Mid-Size SUV",
    tyreType: "Tubeless Radial",
    rimSize: "16 / 17 inch",
    loadSpeedRating: "96H / 98H",
    frontLeft: { size: "215/60 R17", pressure: "33 PSI" },
    frontRight: { size: "215/60 R17", pressure: "33 PSI" },
    rearLeft: { size: "215/60 R17", pressure: "33 PSI" },
    rearRight: { size: "215/60 R17", pressure: "33 PSI" },
    spareTyre: "205/65 R16",
    notes: "Base E/EX trims use 205/65 R16; SX/SX(O) trims use 215/60 R17.",
  },
  {
    id: "hyundai-i20",
    vehicleType: "Car / SUV",
    make: "Hyundai",
    model: "i20",
    aliases: ["i20", "hyundai i20", "elite i20"],
    category: "Premium Hatchback",
    tyreType: "Tubeless Radial",
    rimSize: "15 / 16 inch",
    loadSpeedRating: "88H",
    frontLeft: { size: "195/55 R16", pressure: "33 PSI" },
    frontRight: { size: "195/55 R16", pressure: "33 PSI" },
    rearLeft: { size: "195/55 R16", pressure: "33 PSI" },
    rearRight: { size: "195/55 R16", pressure: "33 PSI" },
    spareTyre: "185/65 R15",
    notes: "Magna/Sportz often run 185/65 R15; Asta/Asta(O) run 195/55 R16.",
  },
  {
    id: "tata-nexon",
    vehicleType: "Car / SUV",
    make: "Tata",
    model: "Nexon",
    aliases: ["nexon", "tata nexon"],
    category: "Compact SUV",
    tyreType: "Tubeless Radial",
    rimSize: "16 inch",
    loadSpeedRating: "95H",
    frontLeft: { size: "215/60 R16", pressure: "32 PSI" },
    frontRight: { size: "215/60 R16", pressure: "32 PSI" },
    rearLeft: { size: "215/60 R16", pressure: "32 PSI" },
    rearRight: { size: "215/60 R16", pressure: "32 PSI" },
    spareTyre: "195/60 R16",
    notes: "Base Smart/XE trims use 195/60 R16; higher trims use 215/60 R16.",
  },
  {
    id: "tata-punch",
    vehicleType: "Car / SUV",
    make: "Tata",
    model: "Punch",
    aliases: ["punch", "tata punch"],
    category: "Micro SUV",
    tyreType: "Tubeless Radial",
    rimSize: "15 / 16 inch",
    loadSpeedRating: "88T / 87H",
    frontLeft: { size: "185/70 R15", pressure: "32 PSI" },
    frontRight: { size: "185/70 R15", pressure: "32 PSI" },
    rearLeft: { size: "185/70 R15", pressure: "32 PSI" },
    rearRight: { size: "185/70 R15", pressure: "32 PSI" },
    spareTyre: "185/70 R15",
    notes: "Creative/Kaziranga trims use 195/60 R16; Pure/Adventure use 185/70 R15.",
  },
  {
    id: "honda-city",
    vehicleType: "Car / SUV",
    make: "Honda",
    model: "City",
    aliases: ["honda city", "city"],
    category: "Mid-Size Sedan",
    tyreType: "Tubeless Radial",
    rimSize: "15 / 16 inch",
    loadSpeedRating: "84H / 87H",
    frontLeft: { size: "185/55 R16", pressure: "32 PSI" },
    frontRight: { size: "185/55 R16", pressure: "32 PSI" },
    rearLeft: { size: "185/55 R16", pressure: "30 PSI" },
    rearRight: { size: "185/55 R16", pressure: "30 PSI" },
    spareTyre: "175/65 R15",
    notes: "V/VX/ZX trims use 185/55 R16; SV trim uses 175/65 R15.",
  },
  {
    id: "toyota-innova-crysta",
    vehicleType: "Car / SUV",
    make: "Toyota",
    model: "Innova Crysta",
    aliases: ["innova", "innova crysta", "toyota innova"],
    category: "Full-Size MPV",
    tyreType: "Tubeless Radial",
    rimSize: "16 / 17 inch",
    loadSpeedRating: "96H / 98V",
    frontLeft: { size: "205/65 R16", pressure: "33 PSI" },
    frontRight: { size: "205/65 R16", pressure: "33 PSI" },
    rearLeft: { size: "205/65 R16", pressure: "33–36 PSI" },
    rearRight: { size: "205/65 R16", pressure: "33–36 PSI" },
    spareTyre: "205/65 R16",
    notes: "Top ZX trim uses 215/55 R17; GX/VX trims use 205/65 R16.",
  },
  {
    id: "kia-seltos",
    vehicleType: "Car / SUV",
    make: "Kia",
    model: "Seltos",
    aliases: ["seltos", "kia seltos"],
    category: "Mid-Size SUV",
    tyreType: "Tubeless Radial",
    rimSize: "16 / 17 inch",
    loadSpeedRating: "96H",
    frontLeft: { size: "215/60 R17", pressure: "33 PSI" },
    frontRight: { size: "215/60 R17", pressure: "33 PSI" },
    rearLeft: { size: "215/60 R17", pressure: "33 PSI" },
    rearRight: { size: "215/60 R17", pressure: "33 PSI" },
    spareTyre: "205/65 R16",
    notes: "HTE/HTK use 205/65 R16; HTX/GTX+ use 215/60 R17 (X-Line uses 215/55 R18).",
  },
];

export function getSearchSizesForSpec(spec) {
  if (!spec) return [];
  const raw =
    spec.vehicleType === "Bike / scooter"
      ? [spec.frontTyre?.searchSize, spec.rearTyre?.searchSize]
      : [spec.frontLeft?.size, spec.rearLeft?.size];
  return [...new Set(raw.filter(Boolean))];
}

export function findVehicleSpec(query = "", make = "", model = "") {
  const needle = `${make || ""} ${model || ""} ${query || ""}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!needle) return null;

  // 1. Exact alias or full name match
  for (const spec of VEHICLE_TYRE_SPECS) {
    const full = `${spec.make} ${spec.model}`.toLowerCase();
    if (full === needle || spec.model.toLowerCase() === needle) return spec;
    if (spec.aliases?.some((a) => a.toLowerCase() === needle)) return spec;
  }

  // 2. Substring / token match
  let best = null;
  let bestScore = 0;
  const tokens = needle.split(/\s+/).filter(Boolean);
  for (const spec of VEHICLE_TYRE_SPECS) {
    const haystack = `${spec.make} ${spec.model} ${(spec.aliases || []).join(" ")}`.toLowerCase();
    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) score += token.length;
    }
    if (haystack.includes(needle)) score += 20;
    if (score > bestScore && score >= 4) {
      bestScore = score;
      best = spec;
    }
  }
  return best;
}

export function searchVehicleSuggestions(query = "", limit = 8) {
  const q = String(query || "").toLowerCase().trim();
  if (!q) return VEHICLE_TYRE_SPECS.slice(0, limit);
  const tokens = q.split(/\s+/).filter(Boolean);
  return VEHICLE_TYRE_SPECS.filter((spec) => {
    const haystack = `${spec.make} ${spec.model} ${spec.category} ${(spec.aliases || []).join(" ")}`.toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  }).slice(0, limit);
}
