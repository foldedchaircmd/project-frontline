import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";

describe("initial application screen", () => {
  it("identifies the project and reports that no theatre is loaded", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: "Project Frontline" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No theatre loaded." })).toBeInTheDocument();
    expect(screen.getByText("Seed 1. The simulation is ready for a scenario.")).toBeInTheDocument();
  });
});
