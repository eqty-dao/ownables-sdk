Feature: Widget fullscreen

  Scenario: Enter from the widget and exit from the wallet
    Given I'm on the homepage
    When I click button "Issue an Ownable"
    And I click button "Potion Drink a colorful potion"
    And the ownable widget is ready
    And I add a fullscreen control to the widget
    And I click button "Request fullscreen" within iframe "Ownable widget"
    Then the widget is fullscreen and has received its fullscreen state
    When I click button "Exit fullscreen"
    Then the widget is inline and has received its fullscreen state
