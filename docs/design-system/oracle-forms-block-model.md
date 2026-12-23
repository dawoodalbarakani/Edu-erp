# Oracle Forms-inspired Form Block Model

Manara's block runtime adopts useful Oracle Forms 6i concepts without copying its implementation or allowing executable trigger strings.

## Block types
- Data Block owns record data, item definitions, current-record position, and optional master-detail metadata.
- Control Block owns transient UI/search/action items and is not treated as persisted record data.
- Data items participate in record validation and persistence workflows.
- Control items represent query criteria, navigation commands, and presentation-only state.

## Record navigation
Pure navigation helpers support First, Previous, Next, and Last. Navigation is bounded and an empty block has currentIndex = -1. API-backed pagination and persistence remain injected application concerns.

## Item validation and triggers
Supported typed trigger points:
- whenValidateItem — runs before required and custom validators.
- whenNewRecordInstance — lifecycle hook when the application activates a record.
- whenRecordCommit — lifecycle hook for a commit workflow.
- whenButtonPressed — action hook for a control item.

Handlers are typed TypeScript callbacks. The runtime intentionally does not evaluate trigger strings, use eval, or treat client-side validation as authorization. The server must revalidate submitted values and enforce tenant, branch, and permission boundaries.

## Master-detail
A relation identifies the master block/item, detail block, and detail foreign key. When the configured master value changes, the application can clear stale detail rows and request the next detail page through an injected API provider. The pure helpers only detect the change and reset local detail state; they do not fabricate records or perform network requests.

## Usage
The foundational state model can be bound to DynamicForm, LOV return items, toolbar navigation, and API-backed master-detail providers in the next UI slice.


## DynamicForm runtime binding

`FormBlockRuntime` composes the block model with the existing Manara `DynamicForm`, shared LOV registry, and record-navigation toolbar. The parent owns the active record and supplies `onRecordChange`; the runtime keeps a synchronous record reference so LOV Return Items that update multiple dependent fields are not lost between callbacks.

On submit, the runtime:
1. Runs `whenValidateItem` and declarative validators for data items represented in the schema.
2. Stops commit and presents validation messages when any item is invalid.
3. Runs `whenRecordCommit` handlers in item registration order.
4. Invokes the injected `onRecordCommit` persistence callback only after client validation succeeds.

When the configured master item changes, `onMasterDetailChange` receives the relation and new key. The application should clear/refetch the detail block through its own API-backed data provider. No persistence, tenant authorization, or permission enforcement is performed in the browser.

\n## Item properties and operation modes\n\nData items may declare `required`, `readOnly`, `insertAllowed`, `updateAllowed`, and `formatMask`. The runtime accepts `insert`, `update`, or `query` mode: insert/update restrictions disable the corresponding browser controls, while query mode is read-only. A mask uses `9` for a digit and `A` for a letter; literal characters are inserted as the value is typed. These are usability constraints only: API endpoints must validate the submitted shape and enforce create/update permissions independently.\n