import { fixtureResponse } from "./articles";

const fetchOriginal = globalThis.fetch;
globalThis.fetch = async (input, init) => fixtureResponse(input) ?? fetchOriginal(input, init);
