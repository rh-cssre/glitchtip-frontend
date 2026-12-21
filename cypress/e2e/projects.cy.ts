import { seedBackend, requestLogin } from "./utils.cy";
import {
  seededOrg,
  secondSeededTeam,
  newProject,
  seededProject1,
} from "../fixtures/variables";

describe("Create New Project", () => {
  beforeEach(() => {
    seedBackend();
    requestLogin();
  });

  it("should render appropriate field and server side errors", () => {
    cy.visit(`/${seededOrg.slug}/settings/projects/new`);
    cy.contains("h1", "New project");
    cy.get("[data-cy=create-project-submit]").click();
    cy.get("[data-cy='project-name-error-required']");
    cy.get("input[formcontrolname=name]").type(
      "While having too many characters in a project name would be rare, this test ensures that the server error field works.",
    );
    cy.get("[data-cy=project-name-error-length]");
  });

  it("create new project with new team but no platform", () => {
    cy.intercept("GET", /\/api\/0\/organizations\/(\?|$)/).as("orgList");
    cy.visit(`/${seededOrg.slug}/settings/projects/new`);
    cy.contains("h1", "New project");
    cy.get("#create-team-from-projects").click();
    cy.contains(
      "Your team slug can only consist of letters, numbers, underscores and/or hyphens.",
    );
    cy.get("input[formcontrolname=slug]").type(secondSeededTeam.slug);
    cy.get("#create-team-submit").click();
    cy.contains(new RegExp("^#" + secondSeededTeam.slug + "$", "g"));
    cy.intercept("POST", `api/0/teams/*/*/projects/`).as(
      "createProjectRequest",
    );
    cy.get("input[formcontrolname=name]").type(newProject.name);
    // A request made before the org list loads falls back to the slug, so
    // only one made after it is sure to carry the id.
    cy.wait("@orgList").then(({ response: orgList }) => {
      const org = orgList!.body.find(
        (o: { slug: string }) => o.slug === seededOrg.slug,
      );
      cy.get("[data-cy=create-project-form]").submit();
      cy.wait("@createProjectRequest").then(({ request, response }) => {
        expect(request.url).to.contain(
          `/api/0/teams/${org.id}/${secondSeededTeam.slug}/projects/`,
        );
        cy.url().should(
          "contain",
          `/${seededOrg.slug}/issues?project=${response?.body.id}`,
        );
      });
    });
  });

  it("create new project with platform and existing team", () => {
    cy.visit(`/${seededOrg.slug}/settings/projects/new`);
    cy.contains("h1", "New project");
    cy.get("input[formcontrolname=name]").type(newProject.name);
    cy.get("[formcontrolname=platform] [data-test]").first().click();
    cy.get("[data-cy=create-project-submit]").click();
  });
});

describe("Edit and Delete a project", () => {
  beforeEach(() => {
    seedBackend();
    requestLogin();
    cy.visit(`/${seededOrg.slug}/settings/projects/${seededProject1.slug}`);
  });

  it("should edit the name of a project", () => {
    cy.get("input[formcontrolname=name]")
      .clear()
      .type(
        "While having too many characters in a project name would be rare, this test ensures that the server error field works.",
      );
    cy.get("#update-project-name").click();
    cy.get("[data-cy='project-name-error-length']");
    cy.get("input[formcontrolname=name]").clear();
    cy.get("#update-project-name").click();
    cy.get("[data-cy='project-name-error-required']");
    cy.get("input[formcontrolname=name]").type("New Project Name");
    cy.get("#update-project-name").click();
    cy.get("h1").should("contain", "New Project Name");
    // delete from db
    cy.get("#delete-project").click();
    cy.get("[data-cy='dialog-match-input']").type(seededProject1.slug);
    cy.get("[data-cy='dialog-confirm']").click();
  });

  it("edit the project platform", () => {
    cy.get("[data-cy='platform-input']").type("WSGI");
    cy.get("[data-cy='platform-option']").last().click();
    cy.get("#update-project-platform").click();
    cy.contains("Your project platform has been updated to WSGI");
  });

  it("should remove the project and redirect to projects page", () => {
    cy.get("#delete-project").click();
    cy.contains("All of its issues, events and settings will be deleted.");
    cy.get("[data-cy='dialog-confirm']").should("be.disabled");
    cy.get("[data-cy='dialog-match-input']").type(seededProject1.slug);
    cy.get("[data-cy='dialog-confirm']").click();
    cy.contains("Your project has been successfully deleted");
    cy.url().should(
      "eq",
      `http://localhost:4200/${seededOrg.slug}/settings/projects`,
    );
  });
});

describe("Add and edit alerts", () => {
  beforeEach(() => {
    seedBackend(true);
    requestLogin();
    cy.visit(
      `/${seededOrg.slug}/settings/projects/${seededProject1.slug}?tab=alerts`,
    );
  });

  it("should add a project alert, remove email recipient, add email recipient back", () => {
    cy.get("#create-new-alert").click();
    cy.get("[data-cy=alert-name]").type("Checkout errors");
    cy.get("[data-cy=quantity]").clear().type("2");
    cy.get("[data-cy=alert-summary]").should(
      "contain",
      "Alerts when an issue gets 2 events in 1 minute.",
    );
    cy.get("[data-cy=save-alert]").click();
    cy.contains("Alert created");
    cy.contains("gt-list-row a", "Checkout errors").click();
    cy.get("[data-cy=quantity]").should("have.value", "2");

    cy.get("[data-cy=delete-recipient]").click();
    cy.contains("This alert isn't being sent anywhere.");
    cy.contains("Nobody is notified until you add a recipient.");

    cy.get("button").contains("Add recipient").click();
    cy.get("[data-cy=recipient-type]")
      .click()
      .get("mat-select")
      .get("mat-option")
      .contains("Email")
      .click();
    cy.get("button").contains("Add Recipient").click();
    cy.contains(".recipient__label", "Email");
    cy.get("[data-cy=save-alert]").click();
    cy.contains("Alert saved");
  });

  it("should add an alert for uptime notifications, then update it to work for error notifications", () => {
    cy.get("#create-new-alert").click();
    cy.get("[data-cy=error-check]").click();
    cy.get("[data-cy=save-alert]").click();
    cy.contains("Select at least one condition: event frequency or uptime.");
    cy.get("[data-cy=uptime-check]").click();
    cy.get("[data-cy=save-alert]").click();
    cy.contains("Alert created");

    cy.contains("gt-list-row a", "Uptime alert").click();
    cy.get("[data-cy=error-check]").find("input").should("not.be.checked");
    cy.get("[data-cy=uptime-check]").find("input").should("be.checked");

    cy.get("[data-cy=error-check]").click();
    cy.get("[data-cy=save-alert]").click();
    cy.contains("Alert saved");

    cy.contains("gt-list-row a", "Event and uptime alert").click();
    cy.get("[data-cy=error-check]").find("input").should("be.checked");
    cy.get("[data-cy=uptime-check]").find("input").should("be.checked");
  });
});
