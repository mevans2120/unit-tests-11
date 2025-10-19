// Sample test file with failing assertion for testing purposes

describe('Sample Math Utils', () => {
  test('should add two numbers correctly', () => {
    const result = 2 + 2;
    expect(result).toBe(5); // Intentionally wrong expected value
  });

  test('should multiply two numbers', () => {
    const result = 3 * 4;
    expect(result).toEqual(12); // This one is correct
  });
});
