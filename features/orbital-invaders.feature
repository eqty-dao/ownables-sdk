Feature: Orbital Invaders

  Scenario: Start the game from the Ownable widget
    Given I record widget asset reads
    And I'm on the homepage
    When I issue Orbital Invaders
    Then the Orbital Invaders start button is ready
    And the game assets have not been requested
    When I start Orbital Invaders
    Then the fullscreen game scores without firing input
    When I exit the Orbital Invaders fullscreen view
    Then the Orbital Invaders start button is ready
    When I switch to a portrait viewport
    And I start Orbital Invaders
    Then Orbital Invaders asks me to rotate

  Scenario: Select from two ships installed through consumption
    Given I record widget asset reads
    And I'm on the homepage
    When I issue Orbital Invaders
    Then the Orbital Invaders start button is ready
    And Orbital Invaders offers only the base ship
    When I click button "Issue an Ownable Create a new ownable from a package"
    And I click button "Solar Lance A ship expansion for Orbital Invaders"
    Then "Solar Lance" shows a centered ship in a square widget
    When I click button "Use Item"
    Then the page contains text "Select which Ownable should consume this"
    When I click button "Orbital Invaders"
    Then text "Consumed" within `main span.line-through` is visible
    When I click button "Issue an Ownable Create a new ownable from a package"
    And I click button "Violet Manta A ship expansion for Orbital Invaders"
    Then "Violet Manta" shows a centered ship in a square widget
    When I click button "Use Item"
    Then the page contains text "Select which Ownable should consume this"
    When I click button "Orbital Invaders"
    Then text "Consumed" within `main span.line-through` is visible
    When I click button "Orbital Invaders"
    Then Orbital Invaders offers all three ships
    When I select Violet Manta and start Orbital Invaders
    Then Orbital Invaders draws the selected ship plugin
