/**
 * Unit tests for thresholds module
 */

const {
  COVERAGE_THRESHOLDS,
  PERFORMANCE_THRESHOLDS,
  ASSERTION_THRESHOLDS,
  EDGE_CASE_THRESHOLDS,
  INDEPENDENCE_THRESHOLDS,
  MAINTAINABILITY_THRESHOLDS,
  DIMENSION_WEIGHTS,
  GRADE_TO_SCORE,
  SCORE_TO_GRADE
} = require('../../../../src/quality/grading/thresholds');

describe('Thresholds', () => {
  describe('COVERAGE_THRESHOLDS', () => {
    test('should have all grade levels', () => {
      expect(COVERAGE_THRESHOLDS).toHaveProperty('A');
      expect(COVERAGE_THRESHOLDS).toHaveProperty('B');
      expect(COVERAGE_THRESHOLDS).toHaveProperty('C');
      expect(COVERAGE_THRESHOLDS).toHaveProperty('D');
      expect(COVERAGE_THRESHOLDS).toHaveProperty('F');
    });

    test('should have descending minimum values', () => {
      expect(COVERAGE_THRESHOLDS.A.min).toBeGreaterThan(COVERAGE_THRESHOLDS.B.min);
      expect(COVERAGE_THRESHOLDS.B.min).toBeGreaterThan(COVERAGE_THRESHOLDS.C.min);
      expect(COVERAGE_THRESHOLDS.C.min).toBeGreaterThan(COVERAGE_THRESHOLDS.D.min);
    });

    test('should have appropriate status values', () => {
      expect(COVERAGE_THRESHOLDS.A.status).toBe('excellent');
      expect(COVERAGE_THRESHOLDS.B.status).toBe('good');
      expect(COVERAGE_THRESHOLDS.C.status).toBe('fair');
    });
  });

  describe('PERFORMANCE_THRESHOLDS', () => {
    test('should have all grade levels', () => {
      expect(PERFORMANCE_THRESHOLDS).toHaveProperty('A');
      expect(PERFORMANCE_THRESHOLDS).toHaveProperty('B');
      expect(PERFORMANCE_THRESHOLDS).toHaveProperty('C');
      expect(PERFORMANCE_THRESHOLDS).toHaveProperty('D');
      expect(PERFORMANCE_THRESHOLDS).toHaveProperty('F');
    });

    test('should have increasing time thresholds', () => {
      expect(PERFORMANCE_THRESHOLDS.A.maxSuiteTime).toBeLessThan(
        PERFORMANCE_THRESHOLDS.B.maxSuiteTime
      );
      expect(PERFORMANCE_THRESHOLDS.B.maxSuiteTime).toBeLessThan(
        PERFORMANCE_THRESHOLDS.C.maxSuiteTime
      );
    });

    test('should have maxSlowTests thresholds', () => {
      expect(PERFORMANCE_THRESHOLDS.A.maxSlowTests).toBeDefined();
      expect(PERFORMANCE_THRESHOLDS.B.maxSlowTests).toBeDefined();
    });
  });

  describe('ASSERTION_THRESHOLDS', () => {
    test('should have percentage thresholds', () => {
      expect(ASSERTION_THRESHOLDS.A.minSpecificPercentage).toBeGreaterThan(
        ASSERTION_THRESHOLDS.B.minSpecificPercentage
      );
    });

    test('should have weak assertion limits', () => {
      expect(ASSERTION_THRESHOLDS.A.maxWeakAssertions).toBeLessThan(
        ASSERTION_THRESHOLDS.B.maxWeakAssertions
      );
    });
  });

  describe('DIMENSION_WEIGHTS', () => {
    test('should have all dimension weights', () => {
      expect(DIMENSION_WEIGHTS).toHaveProperty('coverage');
      expect(DIMENSION_WEIGHTS).toHaveProperty('independence');
      expect(DIMENSION_WEIGHTS).toHaveProperty('assertion');
      expect(DIMENSION_WEIGHTS).toHaveProperty('edgeCase');
      expect(DIMENSION_WEIGHTS).toHaveProperty('maintainability');
      expect(DIMENSION_WEIGHTS).toHaveProperty('performance');
    });

    test('should sum to 1.0', () => {
      const sum = Object.values(DIMENSION_WEIGHTS).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1.0, 5);
    });

    test('should have positive weights', () => {
      Object.values(DIMENSION_WEIGHTS).forEach(weight => {
        expect(weight).toBeGreaterThan(0);
        expect(weight).toBeLessThanOrEqual(1);
      });
    });
  });

  describe('GRADE_TO_SCORE', () => {
    test('should have all grades', () => {
      expect(GRADE_TO_SCORE).toHaveProperty('A');
      expect(GRADE_TO_SCORE).toHaveProperty('B');
      expect(GRADE_TO_SCORE).toHaveProperty('C');
      expect(GRADE_TO_SCORE).toHaveProperty('D');
      expect(GRADE_TO_SCORE).toHaveProperty('F');
    });

    test('should have descending scores', () => {
      expect(GRADE_TO_SCORE.A).toBeGreaterThan(GRADE_TO_SCORE.B);
      expect(GRADE_TO_SCORE.B).toBeGreaterThan(GRADE_TO_SCORE.C);
      expect(GRADE_TO_SCORE.C).toBeGreaterThan(GRADE_TO_SCORE.D);
      expect(GRADE_TO_SCORE.D).toBeGreaterThan(GRADE_TO_SCORE.F);
    });
  });

  describe('SCORE_TO_GRADE', () => {
    test('should be an array', () => {
      expect(Array.isArray(SCORE_TO_GRADE)).toBe(true);
    });

    test('should have descending minimums', () => {
      for (let i = 0; i < SCORE_TO_GRADE.length - 1; i++) {
        expect(SCORE_TO_GRADE[i].min).toBeGreaterThan(SCORE_TO_GRADE[i + 1].min);
      }
    });

    test('should have all grade values', () => {
      const grades = SCORE_TO_GRADE.map(item => item.grade);
      expect(grades).toContain('A');
      expect(grades).toContain('B');
      expect(grades).toContain('C');
      expect(grades).toContain('D');
      expect(grades).toContain('F');
    });
  });
});
