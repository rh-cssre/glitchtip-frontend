import { requestLogin, seedBackend } from "./utils.cy";
import { seededOrg } from "../fixtures/variables";

describe("Organization Settings", () => {
  beforeEach(() => {
    seedBackend();
    requestLogin();
  });

  it(
    "should update the org name, delete org and return to empty org state",
    function () {
      const newOrgName = "e2etestobj-other-org";
      cy.visit(`/${seededOrg.slug}/settings`);
      cy.contains(seededOrg.name);
      cy.get("input[formcontrolname=name]").clear().type(newOrgName);
      cy.get("#update-org").click();
      cy.get("input[formcontrolname=name]").should("have.value", newOrgName);
      cy.get("#delete-org").click();
      cy.contains("Its projects, teams and events are deleted too.");
      cy.intercept("GET", `api/0/projects/*`).as("getProjectsRequest");
      cy.get("[data-cy='dialog-details']").should("contain", "Projects");
      cy.get("[data-cy='dialog-confirm']").should("be.disabled");
      cy.get("[data-cy='dialog-match-input']").type("wrong-slug");
      cy.get("[data-cy='dialog-confirm']").should("be.disabled");
      // Surrounding whitespace is trimmed before matching.
      cy.get("[data-cy='dialog-match-input']")
        .clear()
        .type(` ${seededOrg.slug} `);
      cy.get("[data-cy='dialog-confirm']").should("be.enabled").click();
      cy.contains("successfully deleted");
      cy.url().should("eq", "http://localhost:4200/");
      cy.wait("@getProjectsRequest").then(({ response }) =>
        cy.contains("No organization yet"),
      );
    },
  );
});
