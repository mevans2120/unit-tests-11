/**
 * Unit tests for grader module
 */

const {
  gradeCoverage,
  gradePerformance,
  gradeAssertionQuality,
  gradeEdgeCaseCoverage,
  gradeIndependence,
  gradeMaintainability,
  calculateOverallGrade,
  getGradeStatus
} = require('../../../../src/quality/grading/grader');

describe('Grader', () => {
  describe('gradeCoverage', () => {
    test('should return A for excellent coverage', () => {
      const result = gradeCoverage({
        lines: 95,
        branches: 95,
        functions: 95,
        statements: 95
      });

      expect(result.grade).toBe('A');
      expect(result.status).toBe('excellent');
    });

    test('should return B for good coverage', () => {
      const result = gradeCoverage({
        lines: 85,
        branches: 85,
        functions: 85,
        statements: 85
      });

      expect(result.grade).toBe('B');
      expect(result.status).toBe('good');
    });

    test('should return C for fair coverage', () => {
      const result = gradeCoverage({
        lines: 75,
        branches: 75,
        functions: 75,
        statements: 75
      });

      expect(result.grade).toBe('C');
      expect(result.status).toBe('fair');
    });

    test('should return F for poor coverage', () => {
      const result = gradeCoverage({
        lines: 50,
        branches: 50,
        functions: 50,
        statements: 50
      });

      expect(result.grade).toBe('F');
    });

    test('should use minimum coverage across all metrics', () => {
      const result = gradeCoverage({
        lines: 95,
        branches: 50, // Lowest
        functions: 95,
        statements: 95
      });

      expect(result.score).toBe(50);
      expect(result.grade).toBe('F');
    });
  });

  describe('gradePerformance', () => {
    test('should return A for excellent performance', () => {
      const result = gradePerformance({
        totalTime: 3000,
        avgTestTime: 50,
        slowTestCount: 0
      });

      expect(result.grade).toBe('A');
      expect(result.status).toBe('excellent');
    });

    test('should return B for good performance', () => {
      const result = gradePerformance({
        totalTime: 10000,
        avgTestTime: 200,
        slowTestCount: 1
      });

      expect(result.grade).toBe('B');
      expect(result.status).toBe('good');
    });

    test('should return F for poor performance', () => {
      const result = gradePerformance({
        totalTime: 100000,
        avgTestTime: 2000,
        slowTestCount: 50
      });

      expect(result.grade).toBe('F');
    });

    test('should have numeric score', () => {
      const result = gradePerformance({
        totalTime: 5000,
        avgTestTime: 100,
        slowTestCount: 0
      });

      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
    });
  });

  describe('gradeAssertionQuality', () => {
    test('should return A for excellent assertions', () => {
      const result = gradeAssertionQuality({
        specificPercentage: 95,
        weakAssertionCount: 2,
        avgAssertionsPerTest: 3
      });

      expect(result.grade).toBe('A');
      expect(result.status).toBe('excellent');
    });

    test('should return B for good assertions', () => {
      const result = gradeAssertionQuality({
        specificPercentage: 80,
        weakAssertionCount: 8,
        avgAssertionsPerTest: 2
      });

      expect(result.grade).toBe('B');
    });

    test('should return F for poor assertions', () => {
      const result = gradeAssertionQuality({
        specificPercentage: 30,
        weakAssertionCount: 100,
        avgAssertionsPerTest: 0.5
      });

      expect(result.grade).toBe('F');
    });
  });

  describe('gradeEdgeCaseCoverage', () => {
    test('should return A for comprehensive edge cases', () => {
      const result = gradeEdgeCaseCoverage({
        coveragePercentage: 95,
        boundaryTestCount: 10,
        errorTestCount: 5,
        nullTestCount: 5
      });

      expect(result.grade).toBe('A');
    });

    test('should return F for no edge cases', () => {
      const result = gradeEdgeCaseCoverage({
        coveragePercentage: 0,
        boundaryTestCount: 0,
        errorTestCount: 0,
        nullTestCount: 0
      });

      expect(result.grade).toBe('F');
    });
  });

  describe('gradeIndependence', () => {
    test('should return A for perfect independence', () => {
      const result = gradeIndependence({
        orderDependencies: 0,
        sharedStateIssues: 0,
        randomOrderPassRate: 100
      });

      expect(result.grade).toBe('A');
      expect(result.status).toBe('excellent');
    });

    test('should return F for many dependencies', () => {
      const result = gradeIndependence({
        orderDependencies: 20,
        sharedStateIssues: 15,
        randomOrderPassRate: 50
      });

      expect(result.grade).toBe('F');
    });
  });

  describe('gradeMaintainability', () => {
    test('should return A for excellent maintainability', () => {
      const result = gradeMaintainability({
        avgComplexity: 3,
        duplicationPercentage: 2,
        goodNamingPercentage: 98,
        avgTestLength: 40
      });

      expect(result.grade).toBe('A');
    });

    test('should return F for poor maintainability', () => {
      const result = gradeMaintainability({
        avgComplexity: 30,
        duplicationPercentage: 50,
        goodNamingPercentage: 20,
        avgTestLength: 200
      });

      expect(result.grade).toBe('F');
    });
  });

  describe('calculateOverallGrade', () => {
    test('should calculate overall A grade', () => {
      const result = calculateOverallGrade({
        coverage: 'A',
        performance: 'A',
        assertion: 'A',
        edgeCase: 'A',
        independence: 'A',
        maintainability: 'A'
      });

      expect(result.grade).toBe('A');
      expect(result.score).toBeGreaterThanOrEqual(90);
    });

    test('should calculate weighted average', () => {
      const result = calculateOverallGrade({
        coverage: 'B',
        performance: 'B',
        assertion: 'B',
        edgeCase: 'B',
        independence: 'B',
        maintainability: 'B'
      });

      expect(result.grade).toBe('B');
      expect(result.score).toBeGreaterThanOrEqual(80);
      expect(result.score).toBeLessThan(90);
    });

    test('should return dimension scores', () => {
      const result = calculateOverallGrade({
        coverage: 'A',
        performance: 'B',
        assertion: 'C',
        edgeCase: 'D',
        independence: 'F',
        maintainability: 'A'
      });

      expect(result.dimensionScores).toHaveProperty('coverage');
      expect(result.dimensionScores).toHaveProperty('performance');
      expect(result.dimensionScores.coverage).toBeGreaterThan(
        result.dimensionScores.performance
      );
    });

    test('should handle missing dimensions gracefully', () => {
      const result = calculateOverallGrade({
        coverage: 'A',
        performance: 'B'
      });

      expect(result.grade).toBeDefined();
      expect(result.score).toBeGreaterThan(0);
    });
  });

  describe('getGradeStatus', () => {
    test('should return correct status for each grade', () => {
      expect(getGradeStatus('A')).toBe('excellent');
      expect(getGradeStatus('B')).toBe('good');
      expect(getGradeStatus('C')).toBe('fair');
      expect(getGradeStatus('D')).toBe('needs-improvement');
      expect(getGradeStatus('F')).toBe('needs-improvement');
    });
  });
});
