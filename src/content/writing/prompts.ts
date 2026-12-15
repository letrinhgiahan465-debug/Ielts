import type { WritingPromptDefinition } from "@/domain/writing/schema";

/**
 * Original Shino Writing tasks in the IELTS Academic format. Task 1 data are
 * invented for practice and say so on the chart.
 */
export const WRITING_PROMPTS: WritingPromptDefinition[] = [
  {
    slug: "t1-city-transport",
    task: 1,
    title: "Public transport users in one city",
    topic: "Transport",
    prompt: "The graph below shows the average number of people using three types of public transport each day in one city between 2000 and 2020.\n\nSummarise the main features of the graph and make comparisons where relevant.\n\nWrite at least 150 words.",
    visual: {
      kind: "line",
      title: "Average daily passengers by type of public transport",
      unit: "thousands of passengers",
      categories: ["2000", "2005", "2010", "2015", "2020"],
      series: [
        { name: "Bus", values: [420, 400, 360, 330, 310] },
        { name: "Tram", values: [80, 95, 130, 170, 190] },
        { name: "Metro", values: [0, 60, 150, 240, 300] },
      ],
      note: "Practice data, invented for this task.",
    },
    suggestedMinutes: 20,
    position: 10,
  },
  {
    slug: "t1-household-waste",
    task: 1,
    title: "What happened to household waste",
    topic: "Environment",
    prompt: "The chart below shows how household waste was dealt with in one city in 2005 and 2025.\n\nSummarise the main features of the chart and make comparisons where relevant.\n\nWrite at least 150 words.",
    visual: {
      kind: "bar",
      title: "Household waste by method of disposal",
      unit: "% of all household waste",
      categories: ["Recycled", "Composted", "Landfill", "Incinerated"],
      series: [
        { name: "2005", values: [18, 4, 70, 8] },
        { name: "2025", values: [41, 15, 22, 22] },
      ],
      note: "Practice data, invented for this task.",
    },
    suggestedMinutes: 20,
    position: 20,
  },
  {
    slug: "t2-purpose-of-university",
    task: 2,
    title: "What are universities for?",
    topic: "Education",
    prompt: "Some people believe that universities should focus on giving students the skills that employers need. Others think that the main purpose of a university is to give people access to knowledge for its own sake.\n\nDiscuss both these views and give your own opinion.\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.",
    suggestedMinutes: 40,
    position: 10,
  },
  {
    slug: "t2-private-cars",
    task: 2,
    title: "Too many cars",
    topic: "Cities",
    prompt: "In many cities, the number of private cars on the roads continues to rise.\n\nWhat problems does this cause, and what measures could governments take to reduce these problems?\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.",
    suggestedMinutes: 40,
    position: 20,
  },
  {
    slug: "t2-working-from-home",
    task: 2,
    title: "Working from home",
    topic: "Work",
    prompt: "Some people think that working from home benefits both employees and employers.\n\nTo what extent do you agree or disagree?\n\nGive reasons for your answer and include any relevant examples from your own knowledge or experience.\n\nWrite at least 250 words.",
    suggestedMinutes: 40,
    position: 30,
  },
];
