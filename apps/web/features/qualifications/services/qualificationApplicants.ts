export type Status = "Qualified" | "Not Qualified" | "Pending";
export type Channel = "WhatsApp" | "Facebook" | "Instagram" | "Website" | "App";
export type Period = "day" | "week" | "month";

export type CriterionRow = {
  rule: string;
  pass: boolean;
  value: string;
};

export type Applicant = {
  id: number;
  /** Backend lead UUID — used for flow-answers API. */
  leadId: string;
  /** ISO timestamp from the leads API. */
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  location: string;
  branch: string;
  channel: Channel;
  status: Status;
  timeAgo: string;
  conversationRef: string;
  internalNote: string;
  loanType: string;
  amountIQD: string;
  /** Loan offer accepted in Vitas workflow (qualified leads only). */
  loanOfferAccepted?: boolean;
  criteriaRows: CriterionRow[];
  criteria: {
    employmentStatus: { pass: boolean; value: string };
    monthlyIncome: { pass: boolean; value: string };
    age: { pass: boolean; value: string };
    residency: { pass: boolean; value: string };
  };
};

export function criteriaRowsFrom(base: Applicant["criteria"]): CriterionRow[] {
  return [
    { rule: "Age 25–55", pass: base.age.pass, value: base.age.value },
    { rule: "Monthly income ≥ 500k IQD", pass: base.monthlyIncome.pass, value: base.monthlyIncome.value },
    { rule: "Stable employment", pass: base.employmentStatus.pass, value: base.employmentStatus.value },
    { rule: "Residency ≥ 1 year", pass: base.residency.pass, value: base.residency.value },
  ];
}

type ApplicantInput = Omit<Applicant, "criteriaRows" | "leadId" | "createdAt" | "internalNote"> &
  Partial<Pick<Applicant, "leadId" | "createdAt" | "internalNote">>;

export function makeApplicant(partial: ApplicantInput): Applicant {
  const leadId = partial.leadId ?? `mock-lead-${partial.id}`;
  const createdAt = partial.createdAt ?? new Date().toISOString();
  const { criteria, ...rest } = partial;
  return {
    ...rest,
    leadId,
    createdAt,
    internalNote: partial.internalNote ?? "",
    criteria,
    criteriaRows: criteriaRowsFrom(criteria),
  };
}

/** Approximate age in days for filtering dashboard periods (fractional allowed). */
export function parseTimeAgoToDaysApprox(timeAgo: string): number {
  const s = timeAgo.trim().toLowerCase();
  const minAgo =
    s.match(/^(\d+)\s*m(?:in)?\s*ago$/i) ||
    s.match(/^(\d+)\s*min\s*ago$/i) ||
    s.match(/^(\d+)\s*min$/i);
  if (minAgo) return parseInt(minAgo[1] ?? "0", 10) / (24 * 60);
  const hrAgo = s.match(/^(\d+)\s*h(?:r|rs)?\s*ago$/i) || s.match(/^(\d+)\s*hour/i) || s.match(/^(\d+)\s*h$/i);
  if (hrAgo) return parseInt(hrAgo[1] ?? "0", 10) / 24;
  const dayAgo = s.match(/^(\d+)\s*d(?:ay)?s?\s*ago$/i);
  if (dayAgo) return parseInt(dayAgo[1] ?? "0", 10);
  return 0;
}

export const QUALIFICATION_APPLICANTS: Applicant[] = [
  makeApplicant({
    id: 1,
    name: "Ahmed Hassan",
    phone: "+964 770 123 4411",
    email: "ahmed.hassan@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "44m ago",
    conversationRef: "VT-771522",
    loanType: "Personal loan",
    loanOfferAccepted: true,
    amountIQD: "5,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Salaried (private sector)" },
      monthlyIncome: { pass: true, value: "750,000 IQD / mo" },
      age: { pass: true, value: "34" },
      residency: { pass: true, value: "Baghdad, 8 yrs" },
    },
  }),
  makeApplicant({
    id: 2,
    name: "Fatima Noor",
    phone: "+964 771 555 4418",
    email: "fatima.noor@email.com",
    location: "Erbil",
    branch: "Erbil Main",
    channel: "Facebook",
    status: "Qualified",
    timeAgo: "1h ago",
    conversationRef: "VT-771601",
    loanType: "Small business",
    loanOfferAccepted: true,
    amountIQD: "12,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Self-employed" },
      monthlyIncome: { pass: true, value: "920,000 IQD / mo" },
      age: { pass: true, value: "29" },
      residency: { pass: true, value: "Erbil, 5 yrs" },
    },
  }),
  makeApplicant({
    id: 3,
    name: "Nadia Ahmed",
    phone: "+964 772 660 7712",
    email: "nadia.ahmed@email.com",
    location: "Basra",
    branch: "Basra South",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "2h ago",
    conversationRef: "VT-771598",
    loanType: "Vehicle",
    amountIQD: "18,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Public sector" },
      monthlyIncome: { pass: true, value: "1,100,000 IQD / mo" },
      age: { pass: true, value: "38" },
      residency: { pass: true, value: "Basra, 10 yrs" },
    },
  }),
  makeApplicant({
    id: 4,
    name: "Zainab Youssef",
    phone: "+964 773 902 1190",
    email: "zainab.youssef@email.com",
    location: "Baghdad",
    branch: "Baghdad Central",
    channel: "Instagram",
    status: "Qualified",
    timeAgo: "5h ago",
    conversationRef: "VT-771540",
    loanType: "Personal loan",
    amountIQD: "3,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Freelancer" },
      monthlyIncome: { pass: true, value: "610,000 IQD / mo" },
      age: { pass: true, value: "31" },
      residency: { pass: true, value: "Baghdad, 6 yrs" },
    },
  }),
  makeApplicant({
    id: 5,
    name: "Omar Ibrahim",
    phone: "+964 774 201 0032",
    email: "omar.ibrahim@email.com",
    location: "Sulaymaniyah",
    branch: "Sulaymaniyah",
    channel: "Instagram",
    status: "Not Qualified",
    timeAgo: "6h ago",
    conversationRef: "VT-771489",
    loanType: "Personal loan",
    amountIQD: "8,000,000 IQD",
    criteria: {
      employmentStatus: { pass: false, value: "Unemployed" },
      monthlyIncome: { pass: false, value: "220,000 IQD / mo" },
      age: { pass: true, value: "30" },
      residency: { pass: true, value: "Sulaymaniyah, 4 yrs" },
    },
  }),
  makeApplicant({
    id: 6,
    name: "Ali Karim",
    phone: "+964 750 911 1190",
    email: "ali.karim@email.com",
    location: "Mosul",
    branch: "Mosul",
    channel: "Facebook",
    status: "Not Qualified",
    timeAgo: "8h ago",
    conversationRef: "VT-771455",
    loanType: "Home improvement",
    amountIQD: "25,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Daily wage" },
      monthlyIncome: { pass: false, value: "380,000 IQD / mo" },
      age: { pass: true, value: "42" },
      residency: { pass: true, value: "Mosul, 7 yrs" },
    },
  }),
  makeApplicant({
    id: 7,
    name: "Mohammed Saleh",
    phone: "+964 751 000 1187",
    email: "m.saleh@email.com",
    location: "Kirkuk",
    branch: "Kirkuk",
    channel: "WhatsApp",
    status: "Not Qualified",
    timeAgo: "1d ago",
    conversationRef: "VT-771412",
    loanType: "Personal loan",
    amountIQD: "6,500,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Private sector" },
      monthlyIncome: { pass: false, value: "410,000 IQD / mo" },
      age: { pass: true, value: "25" },
      residency: { pass: false, value: "Kirkuk, 9 mo" },
    },
  }),
  makeApplicant({
    id: 8,
    name: "Layla Mahdi",
    phone: "+964 752 888 3319",
    email: "layla.mahdi@email.com",
    location: "Najaf",
    branch: "Najaf",
    channel: "Website",
    status: "Pending",
    timeAgo: "1d ago",
    conversationRef: "VT-771388",
    loanType: "Education",
    amountIQD: "4,200,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Private sector" },
      monthlyIncome: { pass: false, value: "450,000 IQD / mo" },
      age: { pass: true, value: "23" },
      residency: { pass: true, value: "Najaf, 2 yrs" },
    },
  }),
  makeApplicant({
    id: 9,
    name: "Hassan Ali",
    phone: "+964 753 441 9990",
    email: "hassan.ali@email.com",
    location: "Erbil",
    branch: "Erbil",
    channel: "Facebook",
    status: "Qualified",
    timeAgo: "2d ago",
    conversationRef: "VT-771301",
    loanType: "Personal loan",
    loanOfferAccepted: true,
    amountIQD: "7,250,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Public sector" },
      monthlyIncome: { pass: true, value: "1,050,000 IQD / mo" },
      age: { pass: true, value: "36" },
      residency: { pass: true, value: "Erbil, 11 yrs" },
    },
  }),
  makeApplicant({
    id: 10,
    name: "Sara Khaliq",
    phone: "+964 754 775 1201",
    email: "sara.khaliq@email.com",
    location: "Baghdad",
    branch: "Baghdad",
    channel: "WhatsApp",
    status: "Qualified",
    timeAgo: "3d ago",
    conversationRef: "VT-771244",
    loanType: "Small business",
    loanOfferAccepted: true,
    amountIQD: "15,000,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Self-employed" },
      monthlyIncome: { pass: true, value: "680,000 IQD / mo" },
      age: { pass: true, value: "28" },
      residency: { pass: true, value: "Baghdad, 4 yrs" },
    },
  }),
  makeApplicant({
    id: 11,
    name: "Muna Saeed",
    phone: "+964 755 120 3311",
    email: "muna.saeed@email.com",
    location: "Basra",
    branch: "Basra",
    channel: "Instagram",
    status: "Not Qualified",
    timeAgo: "4d ago",
    conversationRef: "VT-771198",
    loanType: "Personal loan",
    amountIQD: "4,800,000 IQD",
    criteria: {
      employmentStatus: { pass: true, value: "Part-time" },
      monthlyIncome: { pass: false, value: "360,000 IQD / mo" },
      age: { pass: true, value: "27" },
      residency: { pass: true, value: "Basra, 3 yrs" },
    },
  }),
];
