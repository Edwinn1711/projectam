import { afterEach, describe, expect, it, vi } from "vitest";
import { passwordStrength } from "@/lib/password-strength";
import { demoAccounts } from "@/server/demo";

describe("kekuatan password", () => {
  it.each([
    ["short1!", 0],
    ["Password123!", 1],
    ["aaaaaaaaaaaa", 1],
    ["budi-santai-sekali", 1],
    ["kopihujan", 2],
    ["kopi-hujan-senja", 4],
    ["kopihujansenja", 3],
    ["Kx7!mq2Rt9#z", 4],
  ])("%s bernilai %i", (password, score) => {
    expect(passwordStrength(password, ["Budi Santoso", "member1@projectam.com"]).score).toBe(score);
  });
});

describe("akun demo", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "", "false", "1"])("tidak tampil jika DEMO_LOGIN bernilai %s", (value) => {
    vi.stubEnv("DEMO_LOGIN", value);
    expect(demoAccounts()).toEqual([]);
  });

  it("berisi Admin dan Member jika dinyalakan", () => {
    vi.stubEnv("DEMO_LOGIN", "true");
    expect(demoAccounts().map((account) => account.label)).toEqual(["Admin", "Member"]);
  });
});
