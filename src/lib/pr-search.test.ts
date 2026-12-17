import { describe, expect, it } from "vitest";
import { searchPullRequests } from "./pr-search";

const prs = [
  { number: 120, title: "Fix login redirect" },
  { number: 12, title: "Add search to the PR list" },
  { number: 7, title: "Search: rank exact numbers first" },
  { number: 31, title: "Improve research notes" },
  { number: 45, title: "Login: keep the session" }
];
const numbers = (query: string) => searchPullRequests(prs, query, "owner/repo").matches.map(pr => pr.number);

describe("searchPullRequests", () => {
  it("returns the loaded list unchanged for an empty query", () => {
    expect(numbers("  ")).toEqual([120, 12, 7, 31, 45]);
  });
  it("puts the exact number first, then numbers that start with the digits", () => {
    expect(numbers("12")).toEqual([12, 120]);
    expect(numbers("#12")).toEqual([12, 120]);
  });
  it("ranks title start, then word start, then anywhere in the title; ties keep list order", () => {
    expect(numbers("search")).toEqual([7, 12, 31]);
    expect(numbers("login")).toEqual([45, 120]);
    expect(numbers("LOGIN redirect")).toEqual([120]);
  });
  it("matches every word when the phrase is not in the title as typed", () => {
    expect(numbers("session login")).toEqual([45]);
  });
  it("offers a typed number that is not loaded as a lookup result", () => {
    expect(searchPullRequests(prs, "999", "owner/repo")).toEqual({ matches: [], lookupNumber: 999 });
    expect(searchPullRequests(prs, "12", "owner/repo").lookupNumber).toBeUndefined();
  });
  it("reads this repository's PR URL as its number and flags another repository's URL", () => {
    expect(searchPullRequests(prs, "https://github.com/Owner/Repo/pull/7", "owner/repo").matches.map(pr => pr.number)).toEqual([7]);
    expect(searchPullRequests(prs, "https://github.com/Owner/Repo/pull/42", "owner/repo").lookupNumber).toBe(42);
    expect(searchPullRequests(prs, "https://github.com/other/repo/pull/7", "owner/repo")).toEqual({ matches: [], otherRepository: "other/repo" });
  });
});
