import type { BusinessType, Faq } from "@/lib/business";

const common: Faq[] = [
  { question: "What are your opening hours?", answer: "" },
  { question: "Where are you located?", answer: "" },
  { question: "What is your phone number?", answer: "" },
  { question: "Do you have parking?", answer: "" },
];

const byType: Record<BusinessType, Faq[]> = {
  clinic: [
    { question: "Which doctors are available and when?", answer: "" },
    { question: "How much is the consultation fee?", answer: "" },
    { question: "Do I need an appointment or can I walk in?", answer: "" },
    { question: "Do you offer lab tests or X-rays?", answer: "" },
    { question: "Do you accept insurance or panel cards?", answer: "" },
  ],
  salon: [
    { question: "Do you have separate sections for men and women?", answer: "" },
    { question: "Do I need an appointment or can I walk in?", answer: "" },
    { question: "Do you offer bridal packages?", answer: "" },
    { question: "How can I pay? Do you accept cards?", answer: "" },
  ],
  office: [
    { question: "What services do you offer?", answer: "" },
    { question: "Do I need an appointment to visit?", answer: "" },
    { question: "What documents should I bring?", answer: "" },
    { question: "How can I contact someone by email?", answer: "" },
  ],
  school: [
    { question: "How do I apply for admission?", answer: "" },
    { question: "What are the fee details?", answer: "" },
    { question: "What are the school timings?", answer: "" },
    { question: "Which classes or courses do you offer?", answer: "" },
  ],
  other: [
    { question: "What services do you offer?", answer: "" },
    { question: "Do I need an appointment?", answer: "" },
    { question: "How can I pay?", answer: "" },
  ],
};

export function starterFaqs(type: BusinessType): Faq[] {
  return [...common, ...byType[type]].map((f) => ({ ...f }));
}
