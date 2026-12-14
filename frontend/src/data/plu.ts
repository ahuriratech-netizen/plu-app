/**
 * Verified Patriotic League of Uganda facts (source: https://plu.org.ug).
 * Single source of truth — update here, not in individual pages.
 */
export const PLU = {
  name: "Patriotic League of Uganda",
  website: "https://plu.org.ug",
  motto: "One God, One People, One Army!",
  symbol: "Lion",
  colors: ["Yellow", "Red", "Black"],
  vision:
    "To build a united, patriotic, disciplined, prosperous, self-reliant and sovereign Uganda where every citizen is empowered to contribute to national development, guided by integrity, service, constitutionalism and a shared commitment to the common good.",
  mission:
    "To mobilise Ugandans to fulfil their civic duties as citizens of this land, for the benefit of society as a whole and to jealously guard Uganda's unique natural and social harmony.",
  coreValues: [
    "Patriotism",
    "National Unity",
    "Discipline",
    "Service to the Nation",
    "Integrity and Accountability",
    "Socioeconomic Transformation",
    "Youth Empowerment",
    "Sovereignty and Self-Reliance",
    "Constitutionalism and Rule of Law",
    "Community Mobilisation",
  ],
  history: [
    { date: "April 2022", event: "MK Movement began" },
    { date: "7 February 2024", event: "Transformed into the Patriotic League of Uganda at Naguru, Kampala" },
  ],
  leadership: [
    { role: "National Chairman", name: "Gen. Muhoozi Kainerugaba" },
    { role: "National Vice Chairman", name: "Michael Nuwagira" },
    { role: "General Secretary", name: "Hon. Fadil Twalla" },
    { role: "Director of Communications", name: "Andrew Mwenda" },
  ],
  stats: {
    cadres: 96207,
    endorsements: 6_400_000,
  },
  diasporaChapters: ["UK/Ireland", "Australia", "Canada", "USA"],
  headOffice: "Saddler Lane, Plot 7, Naguru, Kampala",
} as const;
