Feature: Issue

  Scenario: Issue a robot example
    Given I'm on the homepage
    When I click button "Issue an Ownable"
    And I click button "Robot An adorable robot companion"
    Then the page does not contain text "Forging Robot"
    Then heading "Robot" is visible
    When I click button "More information"
    Then the page contains text "Signed by:"
    And the page contains text "Media type:"

  Scenario: Issue multiple ownables
    Given I'm on the homepage
    When I click button "Issue an Ownable"
    And I click button "Robot An adorable robot companion"
    And I click button "Issue an Ownable Create a new ownable from a package"
    And I click button "Potion Drink a colorful potion"
    Then the page does not contain text "Forging Potion"
    And navigation "Ownable list" contains text "Robot"
    And heading "Potion" is visible

  @story-20
  Scenario Outline: Forge a Robot add-on from the example catalog
    Given I'm on the homepage
    When I click button "Issue an Ownable"
    And I click button "<example> Add-on for Robot"
    Then the page does not contain text "Forging <example>"
    Then heading "<example>" is visible
    When I click button "More information"
    Then the page contains text "Signed by:"

    Examples:
      | example  |
      | Antenna  |
      | Armor    |
      | Speakers |
