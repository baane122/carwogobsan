// This list seeds the database once. Admin changes to fees and inactive zones take priority.
// https://carwogobsan.com/terms advertises free delivery within Hargeisa city limits.
// Sources for place names (these do not establish service or prices):
// https://euaa.europa.eu/coi/somalia/2025/country-focus/22-hargeisa/221-overview/
// https://opensomaliland.org/locations
export interface DeliveryZone {
  id: string;
  city: string;
  district: string | null;
  fee: number | null;
  active: boolean;
  eta: string;
}

const hargeisa = [
  "26 June",
  "31 May",
  "Ahmed Dhagah",
  "Airport Area",
  "Dabaruq",
  "Ga'an Libah",
  "Golis",
  "Ibrahim Kodbuur",
  "Indho Deero",
  "Jig Jiga Yar",
  "Mo'alim Harun",
  "Mohamed Ali",
  "Mohamed Moge",
  "Mohamoud Haybe",
  "Mothers & Children",
  "New Hargeisa",
  "Sha'ab Area",
  "Sheikh Nur",
  "State House",
  "Other area",
];

const cities = [
  "Badhan",
  "Baki",
  "Baligubadle",
  "Berbera",
  "Borama",
  "Buhoodle",
  "Burao",
  "Caynabo",
  "Ceel Afweyn",
  "Dhahar",
  "Dila",
  "Erigavo",
  "Gabiley",
  "Garadag",
  "Hudun",
  "Las Anod",
  "Las Khorey",
  "Lawyacado",
  "Lughaya",
  "Oodweyne",
  "Salahlay",
  "Sheikh",
  "Taleh",
  "Tog Wajaale",
  "Zeila",
];

const idFromName = (name: string) =>
  name
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-");
export const deliveryZones: DeliveryZone[] = [
  ...hargeisa.map((district) => ({
    id: "hargeisa-" + idFromName(district),
    city: "Hargeisa",
    district,
    fee: 0,
    active: true,
    eta: "",
  })),
  ...cities.map((city) => ({
    id: idFromName(city),
    city,
    district: null,
    fee: null,
    active: true,
    eta: "",
  })),
  { id: "other", city: "Other town", district: null, fee: null, active: true, eta: "" },
];

const somaliPlaceNames: Record<string, string> = {
  Hargeisa: "Hargeysa",
  Borama: "Boorama",
  Buhoodle: "Buuhoodle",
  Burao: "Burco",
  Erigavo: "Ceerigaabo",
  "Las Anod": "Laascaanood",
  "Las Khorey": "Laasqoray",
  Hudun: "Xudun",
  Sheikh: "Sheekh",
  Taleh: "Taleex",
  Zeila: "Saylac",
  "Other town": "Magaalo kale",
  "Other area": "Xaafad kale",
  "Ahmed Dhagah": "Axmed Dhagax",
  "Mohamoud Haybe": "Maxamuud Haybe",
  "Mo'alim Harun": "Macallin Haaruun",
  "Ga'an Libah": "Gacan Libaax",
  "Ibrahim Kodbuur": "Ibraahim Koodbuur",
  "Mohamed Moge": "Maxamed Mooge",
  "New Hargeisa": "Hargeysa Cusub",
  "Airport Area": "Agagaarka garoonka",
  "Sheikh Nur": "Sheekh Nuur",
  "Mohamed Ali": "Maxamed Cali",
};
export function placeName(name: string, somali: boolean) {
  return somali ? (somaliPlaceNames[name] ?? name) : name;
}

export function whatsappLink(message: string, number?: string) {
  const digits = number?.replace(/\D/g, "");
  return (
    "https://wa.me/" +
    (digits && /^\d{7,15}$/.test(digits) ? digits : "252633800999") +
    "?text=" +
    encodeURIComponent(message)
  );
}
