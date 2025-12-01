# Application to People Migration - Implementation Plan

## Overview

Implement an automated migration system that converts approved applications from the `applications` + `application_children` tables into proper `households` and `people` records in the main system. This maintains clean separation between applicants and approved program participants.

## Current Architecture

### Applications System (Public)
- **Route**: `/apply` (public, no auth required)
- **Tables**: `applications`, `application_children`
- **Purpose**: Capture initial family applications with consent forms
- **Workflow**: Submit → Pending → Approved/Rejected

### People Management System (Admin)
- **Route**: `/people` (authenticated users only)
- **Tables**: `people`, `households`, `person_groups`
- **Purpose**: Manage active program participants
- **Features**: Group assignments, attendance, profiles

## Implementation Plan

### Phase 1: Database Schema Changes

#### 1.1 Add Migration Tracking Fields
```sql
-- Add to applications table
ALTER TABLE applications ADD COLUMN migrated_to_household_id UUID REFERENCES households(id);
ALTER TABLE applications ADD COLUMN migrated_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE applications ADD COLUMN migrated_by UUID REFERENCES auth.users(id);

-- Index for performance
CREATE INDEX applications_migrated_idx ON applications(migrated_to_household_id);
```

#### 1.2 Update RLS Policies
- Ensure staff can read/update migration tracking fields
- Add policies for migration functions

### Phase 2: Migration Logic

#### 2.1 Create Migration Service (`/src/services/applicationMigration.ts`)
```typescript
interface MigrationPreview {
  household: HouseholdData;
  people: PersonData[];
  groupAssignments: GroupAssignment[];
  conflicts: MigrationConflict[];
}

interface MigrationResult {
  success: boolean;
  householdId?: string;
  peopleIds?: string[];
  errors?: string[];
}

class ApplicationMigrationService {
  // Preview what will be created
  previewMigration(applicationId: string): Promise<MigrationPreview>
  
  // Execute the migration
  executeMigration(applicationId: string, options?: MigrationOptions): Promise<MigrationResult>
  
  // Check for conflicts (duplicate emails, names, etc.)
  checkConflicts(applicationId: string): Promise<MigrationConflict[]>
}
```

#### 2.2 Migration Business Logic
1. **Create Household**
   - Name: `"${parent_last_name} Family"` or custom
   - Address from parent_address
   - Primary contact: parent email/phone

2. **Create Parent People Records**
   - Primary parent: required fields from application
   - Spouse: if `has_spouse` is true
   - Set `is_child: false`
   - Link to household
   - Set status: `active`

3. **Create Children People Records**
   - Loop through `application_children`
   - Set `is_child: true`
   - Copy consent information to people table
   - Link to household
   - Set status: `active`
   - Auto-assign to appropriate groups based on site/grade

4. **Handle File Migrations**
   - Copy photos to people records
   - Keep consent files linked
   - Update storage references

#### 2.3 Conflict Resolution
- **Duplicate Detection**: Check for existing people with same name/email/phone
- **Group Assignment**: Suggest appropriate groups based on age/grade/site
- **Data Validation**: Ensure all required fields are present

### Phase 3: UI Implementation

#### 3.1 ApplicationDetail Page Enhancements (`/src/pages/ApplicationDetail.tsx`)

**Add Migration Section:**
```jsx
<Card>
  <CardHeader>
    <CardTitle>Migration to People System</CardTitle>
  </CardHeader>
  <CardContent>
    {!application.migrated_to_household_id ? (
      <div className="space-y-4">
        <Button onClick={previewMigration}>
          Preview Migration
        </Button>
        {showPreview && <MigrationPreview data={previewData} />}
        <Button onClick={executeMigration} disabled={!canMigrate}>
          Convert to People Records
        </Button>
      </div>
    ) : (
      <div className="text-green-600">
        ✓ Migrated to household on {application.migrated_at}
        <Button variant="outline" onClick={viewHousehold}>
          View Household
        </Button>
      </div>
    )}
  </CardContent>
</Card>
```

**Add Migration Components:**
- `<MigrationPreview>` - Shows what will be created
- `<ConflictResolver>` - Handle duplicate detection
- `<GroupSelector>` - Allow staff to override group assignments

#### 3.2 Applications Page Enhancements (`/src/pages/Applications.tsx`)

**Add Migration Status Column:**
- Show migration status in applications table
- Filter by migrated/not migrated
- Bulk migration actions for approved applications

#### 3.3 People Page Integration (`/src/pages/People.tsx`)

**Add Source Indicator:**
- Badge/indicator showing people created from applications
- Link back to original application for reference

### Phase 4: Automation Options

#### 4.1 Auto-Migration on Approval (Optional)
```typescript
// In Applications.tsx updateStatusMutation
const handleApproval = async (applicationId: string) => {
  // Update status to approved
  await updateStatus(applicationId, 'approved');
  
  // Option 1: Auto-migrate immediately
  if (autoMigrationEnabled) {
    await migrationService.executeMigration(applicationId);
  }
  
  // Option 2: Show migration prompt
  setShowMigrationPrompt(true);
};
```

#### 4.2 Batch Processing
- Staff dashboard showing pending migrations
- Bulk migration for multiple approved applications
- Validation reports for data quality

### Phase 5: Data Integrity & Validation

#### 5.1 Migration Validation Rules
- **Required Fields**: Ensure all necessary data is present
- **Unique Constraints**: Handle duplicate emails/phones gracefully  
- **Group Compatibility**: Validate age/grade requirements for group assignments
- **Site Access**: Ensure staff can access the target site

#### 5.2 Rollback Capability (Advanced)
- Track migration history
- Ability to reverse migration if needed
- Preserve original application data

#### 5.3 Audit Trail
- Log all migration actions
- Track who performed migrations
- Timestamp all changes

### Phase 6: Testing & Deployment

#### 6.1 Testing Strategy
1. **Unit Tests**: Migration logic functions
2. **Integration Tests**: Database operations
3. **UI Tests**: Migration workflows
4. **Data Validation**: Ensure data integrity

#### 6.2 Deployment Considerations
- Run migrations during low-traffic periods
- Database backup before major migrations
- Gradual rollout with feature flags
- Monitor for performance impacts

## Technical Considerations

### Database Performance
- Add indexes on frequently queried fields
- Consider pagination for large application lists
- Optimize migration queries for bulk operations

### Error Handling
- Graceful failure recovery
- Clear error messages for users
- Logging for debugging
- Transaction rollback on failures

### Security
- Ensure proper RLS policies during migration
- Validate user permissions for migration actions
- Secure file transfers during migration
- Audit log access

### User Experience
- Progress indicators for long migrations
- Clear preview of changes before execution
- Undo capability where possible
- Success confirmations with next steps

## Success Metrics

- **Data Quality**: Successful migration rate (target: >95%)
- **User Efficiency**: Time saved vs manual data entry
- **System Performance**: Migration processing time
- **User Adoption**: Staff usage of migration features

## Timeline Estimate

- **Phase 1** (Database): 2-3 days
- **Phase 2** (Service Logic): 5-7 days  
- **Phase 3** (UI Implementation): 7-10 days
- **Phase 4** (Automation): 3-5 days
- **Phase 5** (Validation): 3-5 days
- **Phase 6** (Testing): 5-7 days

**Total Estimate**: 3-4 weeks for full implementation

## Future Enhancements

- **Smart Group Assignment**: AI-powered group suggestions based on age, location, preferences
- **Duplicate Detection**: Advanced matching algorithms for existing people
- **Bulk Import**: CSV import for external applications
- **Email Notifications**: Auto-notify families when applications are approved/migrated
- **Mobile App Integration**: Push notifications for status updates