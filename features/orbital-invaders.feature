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
