import { tidyRules } from "./tidy";

test("cleans up a dictated dream", () => {
  expect(
    tidyRules("so um i was in this old library and the the books were floating . i'm sure my grandmother was there")
  ).toBe("So I was in this old library and the books were floating. I'm sure my grandmother was there.");
});

test("keeps real doubled words and paragraphs", () => {
  expect(tidyRules("i had had enough\n\n\n\nthen it was very very dark")).toBe(
    "I had had enough.\n\nThen it was very very dark."
  );
});

test("leaves Hindi and Tamil text alone apart from spacing", () => {
  expect(tidyRules("मैं  एक  पुराने घर में था")).toBe("मैं एक पुराने घर में था");
  expect(tidyRules("நான் கனவு கண்டேன்")).toBe("நான் கனவு கண்டேன்");
});

test("does not touch words that only contain filler letters", () => {
  expect(tidyRules("my umbrella was in the summer house, hmm, strange")).toBe(
    "My umbrella was in the summer house, strange."
  );
});
