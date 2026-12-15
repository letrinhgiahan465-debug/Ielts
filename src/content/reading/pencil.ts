import type { ReadingTestDefinition } from "@/domain/reading/schema";

/**
 * Shino original practice passage (Academic, one passage, 13 questions).
 * Written for this site; not taken from any IELTS publication. Facts kept to
 * widely documented history, with contested claims presented as contested.
 */
export const pencilPassage: ReadingTestDefinition = {
  slug: "the-humble-pencil",
  kind: "practice",
  title: "The humble pencil",
  description: "One Academic passage with 13 questions: matching headings, True / False / Not Given, multiple choice and sentence completion.",
  topic: "History of technology",
  durationSeconds: 20 * 60,
  sourceType: "original",
  position: 10,
  body: {
    passages: [
      {
        key: "p1",
        title: "The humble pencil",
        paragraphs: [
          {
            label: "A",
            text: "Few objects are as ordinary as the pencil. It waits in kitchen drawers, rides behind the ears of carpenters and is handed out by the box in schools around the world. Because it is so cheap and so familiar, it is easy to assume that it has always looked the way it does today. In fact, the modern pencil is the product of more than four centuries of experiment, accident and commercial rivalry, and almost every feature of it, from the material inside to the paint on the outside, has a story behind it.",
          },
          {
            label: "B",
            text: "Most accounts begin in the sixteenth century in Borrowdale, a valley in the north-west of England, where a deposit of unusually pure, solid graphite was discovered. Local farmers are said to have used lumps of it to mark their sheep. The material left a dark, clean line, but it was soft and stained the fingers, so people began wrapping sticks of it in string or sheepskin to make it easier to hold. At the time, nobody understood what the substance was. It looked and behaved rather like lead, and it was widely believed to be a form of that metal; it was even called plumbago, from the Latin word for lead. Only in the late eighteenth century did chemists establish that graphite is in fact a form of carbon. The mistake has never quite disappeared: we still speak of pencil lead, and some people still worry that chewing a pencil could poison them, although modern pencils contain no lead at all.",
          },
          {
            label: "C",
            text: "The Borrowdale deposit was remarkable not only for its purity but for its rarity. Nowhere else in Europe produced graphite that could simply be sawn into sticks, and the material soon found uses far beyond writing, including the lining of moulds for casting cannonballs. As its value rose, the mine was guarded, and for long periods extraction was deliberately limited, sometimes to a few weeks a year, so that prices stayed high. Theft became a serious problem, and stealing graphite was eventually made a criminal offence carrying heavy penalties. For a time, the best pencils in Europe depended almost entirely on what could be dug out of a single English hillside.",
          },
          {
            label: "D",
            text: "That dependence became a problem for France in the 1790s, when war cut the country off from English supplies. The French government turned to Nicolas-Jacques Conté, an engineer and inventor, to find a substitute. In 1795 Conté patented a method of grinding lower-quality graphite into a powder, mixing it with clay and water, pressing the paste into thin rods and firing them in a kiln. The result was not merely a replacement but an improvement. By changing the proportion of clay to graphite, a manufacturer could control how the pencil behaved: more clay produced a harder point and a paler, finer line, while more graphite gave a softer point and a darker line. The grading systems printed on pencils today, with letters such as H for hard and B for black, are descendants of this idea.",
          },
          {
            label: "E",
            text: "The graphite core also needed a case. Early makers cut a groove into a strip of wood, pressed the graphite into it and glued a second strip on top, and the principle of sandwiching the core between two halves of wood is still used. As pencil-making became an industry in the nineteenth century, particularly in southern Germany and later in the United States, manufacturers experimented with many kinds of timber. Cedar became the preferred choice because it is soft, has a straight grain and can be sharpened cleanly without splintering. Finding enough suitable wood has been a recurring concern for the industry, and some producers have turned to managed forests or to other species that can be treated to behave like cedar.",
          },
          {
            label: "F",
            text: "The outside of the pencil carries its own history. The familiar six-sided shape is efficient to manufacture and has a practical advantage: it does not roll off a sloping desk. Round pencils have never disappeared, however, and remain popular with many artists, who turn the pencil in their fingers as they draw to keep the point even. The colour yellow, which dominates the market in North America, is harder to explain. A popular story holds that at the end of the nineteenth century a European manufacturer painted its finest pencils yellow to suggest a link with high-quality graphite from Asia and with the colour associated with the Chinese emperor. The story is often repeated, but historians treat it with some caution, and there is no firm evidence that customers made the connection.",
          },
          {
            label: "G",
            text: "Even the eraser on the end of many pencils has a complicated past. In 1858 an American, Hymen Lipman, received a patent for a pencil with a piece of rubber fixed to one end. The patent was later sold, and its owner attempted to collect payments from other manufacturers. The case eventually reached the United States Supreme Court, which ruled in 1875 that the patent was invalid because it simply joined two things that already existed without producing any new effect. Despite this, the combination proved so convenient that it became standard on American school pencils. More than four hundred years after the discovery at Borrowdale, the pencil survives in an age of screens because it needs no power, works at almost any temperature and allows mistakes to be removed in seconds.",
          },
        ],
      },
    ],
    groups: [
      {
        key: "g1",
        passage: "p1",
        type: "matching",
        instructions: "Questions 1–4. The passage has seven paragraphs, A–G. Choose the correct heading for paragraphs B–E from the list of headings below. There are more headings than paragraphs.",
        options: [
          { id: "i", text: "A mistaken identity that lingers" },
          { id: "ii", text: "Protecting a scarce resource" },
          { id: "iii", text: "A shortage that led to a lasting technique" },
          { id: "iv", text: "Choosing the right material for the outer case" },
          { id: "v", text: "Why some artists prefer round pencils" },
          { id: "vi", text: "The first pencil factory in England" },
          { id: "vii", text: "A legal dispute over a simple addition" },
        ],
        questions: [
          { key: "q1", number: 1, prompt: "Paragraph B" },
          { key: "q2", number: 2, prompt: "Paragraph C" },
          { key: "q3", number: 3, prompt: "Paragraph D" },
          { key: "q4", number: 4, prompt: "Paragraph E" },
        ],
      },
      {
        key: "g2",
        passage: "p1",
        type: "tfng",
        instructions: "Questions 5–9. Do the following statements agree with the information given in the passage? Choose TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, or NOT GIVEN if there is no information on this.",
        questions: [
          { key: "q5", number: 5, prompt: "People in the sixteenth century knew that graphite was a form of carbon." },
          { key: "q6", number: 6, prompt: "Mining at Borrowdale was at times restricted in order to protect the price of graphite." },
          { key: "q7", number: 7, prompt: "Conté's pencils were cheaper to buy than pencils made from Borrowdale graphite." },
          { key: "q8", number: 8, prompt: "Adding more clay to the mixture produces a darker line." },
          { key: "q9", number: 9, prompt: "Historians agree on why pencils were first painted yellow." },
        ],
      },
      {
        key: "g3",
        passage: "p1",
        type: "mcq",
        instructions: "Questions 10–11. Choose the correct letter, A, B, C or D.",
        questions: [
          {
            key: "q10",
            number: 10,
            prompt: "According to the writer, cedar became the preferred wood for pencils because it",
            options: [
              { id: "A", text: "was cheaper than other kinds of timber." },
              { id: "B", text: "could be sharpened without breaking into splinters." },
              { id: "C", text: "protected the graphite from damp." },
              { id: "D", text: "grew close to the main pencil factories." },
            ],
          },
          {
            key: "q11",
            number: 11,
            prompt: "What did the Supreme Court decide about Lipman's patent?",
            options: [
              { id: "A", text: "It should be extended to other manufacturers." },
              { id: "B", text: "It had been sold without Lipman's permission." },
              { id: "C", text: "It was not valid because it only combined two existing items." },
              { id: "D", text: "It applied only to pencils used in schools." },
            ],
          },
        ],
      },
      {
        key: "g4",
        passage: "p1",
        type: "completion",
        word_limit: 2,
        instructions: "Questions 12–13. Complete the sentences below. Choose NO MORE THAN TWO WORDS from the passage for each answer.",
        questions: [
          { key: "q12", number: 12, prompt: "Conté pressed the graphite and clay paste into rods and fired them in a ______." },
          { key: "q13", number: 13, prompt: "According to some accounts, farmers in Borrowdale used graphite to mark their ______." },
        ],
      },
    ],
  },
  answerKey: {
    q1: { accept: ["i"], explanation: "Paragraph B explains that graphite was believed to be lead, and that the mistake survives in the phrase \"pencil lead\". Heading i: a mistaken identity that lingers." },
    q2: { accept: ["ii"], explanation: "Paragraph C describes how the rare Borrowdale deposit was guarded, extraction was limited and theft was made a crime. Heading ii: protecting a scarce resource." },
    q3: { accept: ["iii"], explanation: "Paragraph D: war cut France off from English graphite, and Conté's answer (graphite mixed with clay) is still the basis of pencil grades. Heading iii: a shortage that led to a lasting technique." },
    q4: { accept: ["iv"], explanation: "Paragraph E is about the wooden case and why cedar was chosen. Heading iv. Heading v (round pencils) belongs to paragraph F and vii (the legal dispute) to paragraph G, which are not asked." },
    q5: { accept: ["FALSE"], explanation: "Paragraph B: \"At the time, nobody understood what the substance was\"; it was thought to be lead, and only in the late eighteenth century did chemists show it is carbon. The statement contradicts the passage." },
    q6: { accept: ["TRUE"], explanation: "Paragraph C: \"for long periods extraction was deliberately limited, sometimes to a few weeks a year, so that prices stayed high.\"" },
    q7: { accept: ["NOT GIVEN"], explanation: "Paragraph D says Conté's pencils were an improvement and lets makers control hardness, but it never compares their price with Borrowdale pencils." },
    q8: { accept: ["FALSE"], explanation: "Paragraph D: \"more clay produced a harder point and a paler, finer line, while more graphite gave ... a darker line.\" More clay gives a paler line, not a darker one." },
    q9: { accept: ["FALSE"], explanation: "Paragraph F: the yellow story \"is often repeated, but historians treat it with some caution\". Historians do not agree, so the statement contradicts the passage." },
    q10: { accept: ["B"], explanation: "Paragraph E: cedar \"can be sharpened cleanly without splintering.\" Price, damp and location are not given as reasons." },
    q11: { accept: ["C"], explanation: "Paragraph G: the court ruled the patent invalid \"because it simply joined two things that already existed without producing any new effect.\"" },
    q12: { accept: ["kiln"], explanation: "Paragraph D: Conté pressed the paste \"into thin rods and fir[ed] them in a kiln.\"" },
    q13: { accept: ["sheep"], explanation: "Paragraph B: \"Local farmers are said to have used lumps of it to mark their sheep.\"" },
  },
};
