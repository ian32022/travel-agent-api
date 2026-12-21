let lastApiSummary = null;

export const setLastApiSummary = (summary) => {
  lastApiSummary = summary;
};

export const getLastApiSummary = () => lastApiSummary;

export const resetTestContext = () => {
  lastApiSummary = null;
};
