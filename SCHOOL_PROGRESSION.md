# School admission through promotion

## Prepare the school

1. In Academic Setup, verify the current academic year and create the following year. Keep dates separate. The promotion screen picks the next open year by start date.
2. Check the class order, subject assignments, active sections and section capacities. A school can reuse the same class and section across years. Set the class fee policy for the new year before moving students. An active policy without a specified year is the fallback. Missing policies do not generate charges.
3. Check legacy placements before starting. Each active student needs a matching enrollment for the same school, year, class, section and roll. Resolve inconsistent records before closing the year.

## Enroll a student

- In **Admissions**, select **Enquiries** and **New enquiry**. Enter the student’s own email, a ten-digit contact number, the requested class and location. Use **Edit** for a follow-up note or a stage change.
- Use **Start application**. Review the student’s information. Record notes and update status as appropriate. A rejected application must be reopened before enrollment. Removing an unconfirmed application releases the enquiry for another application. Confirmed applications are retained.
- Select **Enroll**, check the year, class, section and roll, then **Confirm & Enroll Student**. Supply a separate verified parent email and mobile to link a parent account. The contact details must match any existing active parent at this school. Save newly issued temporary passwords securely before dismissing the confirmation.
- Use **Direct Student Entry** for a student without an application. Use **Import CSV** in **All Students** for a group in a single placement. Download the header, supply one line per student, preserve empty columns and upload the CSV. Preview runs the enrollment operations in a transaction that is rolled back. Confirmation repeats the checks using current availability. Each batch accepts up to 50 students.

## Manage exits

In **All Students**, open **Enrollment history** on the student’s row. The history includes prior years, moves and outstanding fees. Use **Close enrollment** for a transfer, withdrawal or graduation. A transfer requires a destination, reason and unique transfer certificate number. This records a transfer out and disables student access. No records are copied to another school. Use the existing certificate workflow to issue a document. A final exit retains previous enrollments and financial records.

## Publish results

1. In **Examinations**, create the exam in its academic year. Select **Marks Entry & Grading**, the exam, class, section and subject. Load the roster.
2. Set the theory maximum to split the subject total between theory and practical where needed. Enter every score or explicitly mark the student absent. Save the marks. Reload the sheet to review or correct entries before publishing.
3. The school administrator should check every intended subject and class. **Approve & publish** locks the exam. The server checks missing active students in each started section and subject. It cannot infer a subject or section that was never entered.
4. Open **CCE Report Cards**, search for the student and generate the report. Attendance without records is shown as unrecorded. Older report cards use the enrollment for the exam year, including the original class and roll.

## Promote and close

1. Open **Student Promotion**. Choose the source year, class, optional section and promotion class. Load the roster.
2. Review the published marks. Percentages use total earned marks divided by total possible marks. Students without published results are identified. Decisions are manual. A blank decision leaves the student untouched. **Await re-exam** keeps the student in the current roster pending a final decision.
3. Select decisions individually or for the displayed page. Check each destination section and roll. Save up to 100 decisions together. If any placement fails, the entire batch is rolled back. Correct the error or refresh the roster when another administrator changed a record.
4. Check **Promotion history**. Students who advance or repeat have a new enrollment and keep their prior record. Continuing students are not charged a second admission fee. Graduates and withdrawals retain their records and lose student access.
5. Check the unresolved count for the whole school. Resolve any inactive or suspended enrollments through appropriate reactivation or final exit. When the count reaches zero, confirm the year close. The previous year becomes completed, the next becomes current and the closing administrator and date are recorded.

## Access and verification

Admissions officers can manage intake and registration. School administrators control exits, promotion and publication. Teachers need a class, section or applicable timetable assignment for marks. Students and linked parents can retrieve only their own published reports.

The isolated checks in `backend/tests/schoolLifecycleBrowser.test.js` and `backend/tests/schoolLifecycleHttp.test.js` run against a fresh local database. The browser test uses the production school build. Neither suite requires an outbound provider.
