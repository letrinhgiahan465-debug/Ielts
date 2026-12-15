/**
 * Free practice material published by the IELTS test partners themselves.
 * Shino only links to these pages; nothing from them is copied into the app.
 */
export interface OfficialPracticeLink {
  provider: string;
  title: string;
  description: string;
  url: string;
}

export const OFFICIAL_PRACTICE_LINKS: readonly OfficialPracticeLink[] = [
  {
    provider: "British Council",
    title: "IELTS Academic free practice tests",
    description: "Timed practice tests for all four skills, with answer keys, from the British Council.",
    url: "https://takeielts.britishcouncil.org/en-gb/prepare/ielts-free-practice-mock-tests/academic",
  },
  {
    provider: "IDP IELTS",
    title: "Free IELTS practice test",
    description: "Free online practice in the computer-delivered format, from IDP.",
    url: "https://ielts.idp.com/prepare/free-practice-test",
  },
];
