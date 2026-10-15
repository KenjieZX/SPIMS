// Throw from services; controllers translate it into a response.
export const httpError = (status, message) => Object.assign(new Error(message), { status });
