# Report Generation Module

This module handles the generation of comprehensive test quality reports in Markdown format.

## Overview

The report generation system assembles data from the quality orchestrator and fix orchestrator into a well-formatted, human-readable markdown report with 6 quality dimensions, fix summaries, and actionable recommendations.

## Components

### Formatters

**markdown-formatter.js**
- Headers, lists, code blocks
- Bold, italic, links
- Inline code, blockquotes
- Grades, status badges, symbols
- Percentages, numbers

**table-formatter.js**
- Markdown table generation
- Column alignment (left/center/right)
- Coverage tables
- Performance tables
- Metrics tables

### Section Builders

**executive-summary.js**
- Overall assessment
- High-level summary
- Overall grade display

**fix-summary.js**
- List of fixed tests
- Fix descriptions
- Attempt counts

**removal-recommendations.js**
- Detailed problematic test analysis
- Evidence and justification
- Impact analysis

**quality-analysis.js**
- All 6 quality dimensions
- Metrics tables
- Issues and recommendations
- Dimension-specific formatting

**action-items.js**
- Prioritized action items (High/Medium/Low)
- Extracted from quality analysis
- Organized by severity

**conclusion.js**
- Summary of findings
- Next steps
- Recommendations based on grade

### Main Generator

**report-generator.js**
- Orchestrates all section builders
- Assembles complete report
- Generates header with metadata
- Returns content and metadata

**report-writer.js**
- Writes reports to filesystem
- Creates report directory
- Generates timestamped filenames
- Handles file I/O errors

## Report Structure

Generated reports follow this structure:

1. **Header** - Title, timestamp, project name, test counts, pass rate
2. **Executive Summary** - 2-3 sentences with overall grade
3. **Fix Summary** - Tests fixed with descriptions
4. **Tests Recommended for Removal** - Detailed justification for problematic tests
5. **Quality Analysis** - All 6 dimensions:
   - Code Coverage
   - Test Independence/Isolation
   - Assertion Quality
   - Edge Case Coverage
   - Test Maintainability
   - Performance
6. **Action Items** - Prioritized by High/Medium/Low
7. **Conclusion** - Summary and next steps

## Usage

### Generate Report

```javascript
const { generateReport } = require('./report/report-generator');

const report = await generateReport(
  qualityReport,  // From quality orchestrator
  fixSummary,     // From fix orchestrator
  {
    projectName: 'my-project',
    totalTests: 247,
    passRate: 100
  }
);

console.log(report.content); // Markdown content
console.log(report.metadata); // Report metadata
```

### Generate and Write Report

```javascript
const { generateAndWriteReport } = require('./report/report-generator');

const result = await generateAndWriteReport(
  qualityReport,
  fixSummary,
  {
    projectName: 'my-project',
    totalTests: 247,
    reportPath: './test-reports',  // Output directory
    filename: 'custom-name.md'     // Optional custom filename
  }
);

console.log(result.filePath); // Path to written report
```

### Custom Section Building

```javascript
const { buildExecutiveSummary } = require('./report/sections/executive-summary');
const { buildQualityAnalysis } = require('./report/sections/quality-analysis');

// Build individual sections
const summary = buildExecutiveSummary(qualityReport, fixSummary);
const analysis = buildQualityAnalysis(qualityReport);
```

## Report Filename Format

Reports are written with timestamped filenames:
```
test-quality-report-YYYYMMDD-HHMMSS.md
```

Example: `test-quality-report-20240115-143022.md`

## Configuration

Report path is configured in `.claudecode/test-quality-enforcer.json`:

```json
{
  "reportPath": "./test-reports"
}
```

Default: `./test-reports`

## Testing

Run report generation tests:
```bash
npm test -- tests/unit/report/
```

Generate sample report:
```bash
node scripts/generate-sample-report.js
```

## Quality Dimensions

### 1. Code Coverage
- Lines, branches, functions, statements
- Low coverage files
- Threshold comparisons

### 2. Test Independence/Isolation
- Global state modifications
- Order dependencies
- Shared test setup

### 3. Assertion Quality
- Specific vs generic assertions
- Weak assertion detection
- Assertion distribution metrics

### 4. Edge Case Coverage
- Boundary values
- Null/undefined handling
- Error conditions
- Well-covered vs missing areas

### 5. Test Maintainability
- Test length
- Code duplication
- Naming conventions
- Organization

### 6. Performance
- Suite execution time
- Average test time
- Slow test identification
- Optimization opportunities

## Output Examples

See `sample-reports/` directory for example generated reports.

## Dependencies

- **file-utils**: File I/O operations
- **timestamp-utils**: Timestamp formatting
- **logger**: Logging operations
- **quality-orchestrator**: Quality analysis data
- **fix-orchestrator**: Fix summary data
