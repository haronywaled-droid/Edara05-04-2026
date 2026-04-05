import test from "node:test";
import assert from "node:assert/strict";
import { buildPublicationMemosQueryParams } from "./publicationMemosQuery.js";

test("maps projectName-only filter to backend search param", () => {
  const params = buildPublicationMemosQueryParams({
    page: 1,
    limit: 10,
    projectName: "  مشروع النشر  ",
  });

  assert.deepEqual(params, {
    page: 1,
    limit: 10,
    search: "مشروع النشر",
  });
});

test("preserves projectNumber filtering while adding search from projectName", () => {
  const params = buildPublicationMemosQueryParams({
    page: 2,
    limit: 10,
    projectNumber: "PR-45",
    projectName: "مشروع ألف",
  });

  assert.deepEqual(params, {
    page: 2,
    limit: 10,
    projectNumber: "PR-45",
    search: "مشروع ألف",
  });
});

test("keeps explicit search and removes unsupported projectName param", () => {
  const params = buildPublicationMemosQueryParams({
    page: 1,
    limit: 10,
    projectName: "مشروع باء",
    search: "بحث عام",
  });

  assert.deepEqual(params, {
    page: 1,
    limit: 10,
    search: "بحث عام",
  });
});
