import { setup, types } from "xstate";

export type DatePickerSlotIndex = 0 | 1;

export interface DatePickerDraftContext {
  readonly startDraft: string | null;
  readonly startDraftFor: string;
  readonly endDraft: string | null;
  readonly endDraftFor: string;
}

export const datePickerDraftMachine = setup({
  schemas: {
    context: types<DatePickerDraftContext>(),
    events: {
      TYPE: types<{
        readonly index: DatePickerSlotIndex;
        readonly text: string;
        readonly valueKey: string;
      }>(),
      MARK_INVALID: types<{
        readonly index: DatePickerSlotIndex;
        readonly valueKey: string;
      }>(),
      COMMIT_PARTIAL: types<{
        readonly valueKey: string;
        readonly startDraft: string | null;
        readonly endDraft: string | null;
        readonly startInvalid: boolean;
        readonly endInvalid: boolean;
      }>(),
      CLEAR_ALL: types<{ readonly valueKey: string }>(),
      SYNC_VALUE: types<{ readonly valueKey: string }>(),
    },
  },
}).createMachine({
  id: "jokiDatePickerDraft" as const,
  type: "parallel",
  context: {
    startDraft: null,
    startDraftFor: "",
    endDraft: null,
    endDraftFor: "",
  },
  states: {
    start: {
      initial: "clean",
      states: {
        clean: {
          on: {
            TYPE: ({ context, event }) =>
              event.index === 0
                ? {
                    target: "drafting",
                    context: {
                      ...context,
                      startDraft: event.text,
                      startDraftFor: event.valueKey,
                    },
                  }
                : {},
            MARK_INVALID: () => ({}),
            COMMIT_PARTIAL: ({ context, event }) =>
              event.startDraft !== null
                ? {
                    target: event.startInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      startDraft: event.startDraft,
                      startDraftFor: event.valueKey,
                    },
                  }
                : {},
            CLEAR_ALL: ({ context, event }) => ({
              context: { ...context, startDraft: null, startDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.startDraftFor === event.valueKey
                ? {}
                : { context: { ...context, startDraft: null, startDraftFor: event.valueKey } },
          },
        },
        drafting: {
          on: {
            TYPE: ({ context, event }) => {
              if (event.index === 0) {
                return {
                  context: {
                    ...context,
                    startDraft: event.text,
                    startDraftFor: event.valueKey,
                  },
                };
              }
              return context.startDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {};
            },
            MARK_INVALID: ({ context, event }) =>
              event.index === 0 && context.startDraftFor === event.valueKey
                ? { target: "invalid" }
                : {},
            COMMIT_PARTIAL: ({ context, event }) =>
              event.startDraft === null
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {
                    target: event.startInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      startDraft: event.startDraft,
                      startDraftFor: event.valueKey,
                    },
                  },
            CLEAR_ALL: ({ context, event }) => ({
              target: "clean",
              context: { ...context, startDraft: null, startDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.startDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {},
          },
        },
        invalid: {
          on: {
            MARK_INVALID: () => ({}),
            TYPE: ({ context, event }) => {
              if (event.index === 0) {
                if (context.startDraftFor === event.valueKey) {
                  return { context: { ...context, startDraft: event.text } };
                }
                return {
                  target: "drafting",
                  context: {
                    ...context,
                    startDraft: event.text,
                    startDraftFor: event.valueKey,
                  },
                };
              }
              return context.startDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {};
            },
            COMMIT_PARTIAL: ({ context, event }) =>
              event.startDraft === null
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {
                    target: event.startInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      startDraft: event.startDraft,
                      startDraftFor: event.valueKey,
                    },
                  },
            CLEAR_ALL: ({ context, event }) => ({
              target: "clean",
              context: { ...context, startDraft: null, startDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.startDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, startDraft: null, startDraftFor: event.valueKey },
                  }
                : {},
          },
        },
      },
    },
    end: {
      initial: "clean",
      states: {
        clean: {
          on: {
            MARK_INVALID: () => ({}),
            TYPE: ({ context, event }) =>
              event.index === 1
                ? {
                    target: "drafting",
                    context: {
                      ...context,
                      endDraft: event.text,
                      endDraftFor: event.valueKey,
                    },
                  }
                : {},
            COMMIT_PARTIAL: ({ context, event }) =>
              event.endDraft !== null
                ? {
                    target: event.endInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      endDraft: event.endDraft,
                      endDraftFor: event.valueKey,
                    },
                  }
                : {},
            CLEAR_ALL: ({ context, event }) => ({
              context: { ...context, endDraft: null, endDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.endDraftFor === event.valueKey
                ? {}
                : { context: { ...context, endDraft: null, endDraftFor: event.valueKey } },
          },
        },
        drafting: {
          on: {
            TYPE: ({ context, event }) => {
              if (event.index === 1) {
                return {
                  context: {
                    ...context,
                    endDraft: event.text,
                    endDraftFor: event.valueKey,
                  },
                };
              }
              return context.endDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {};
            },
            MARK_INVALID: ({ context, event }) =>
              event.index === 1 && context.endDraftFor === event.valueKey
                ? { target: "invalid" }
                : {},
            COMMIT_PARTIAL: ({ context, event }) =>
              event.endDraft === null
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {
                    target: event.endInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      endDraft: event.endDraft,
                      endDraftFor: event.valueKey,
                    },
                  },
            CLEAR_ALL: ({ context, event }) => ({
              target: "clean",
              context: { ...context, endDraft: null, endDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.endDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {},
          },
        },
        invalid: {
          on: {
            MARK_INVALID: () => ({}),
            TYPE: ({ context, event }) => {
              if (event.index === 1) {
                if (context.endDraftFor === event.valueKey) {
                  return { context: { ...context, endDraft: event.text } };
                }
                return {
                  target: "drafting",
                  context: {
                    ...context,
                    endDraft: event.text,
                    endDraftFor: event.valueKey,
                  },
                };
              }
              return context.endDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {};
            },
            COMMIT_PARTIAL: ({ context, event }) =>
              event.endDraft === null
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {
                    target: event.endInvalid ? "invalid" : "drafting",
                    context: {
                      ...context,
                      endDraft: event.endDraft,
                      endDraftFor: event.valueKey,
                    },
                  },
            CLEAR_ALL: ({ context, event }) => ({
              target: "clean",
              context: { ...context, endDraft: null, endDraftFor: event.valueKey },
            }),
            SYNC_VALUE: ({ context, event }) =>
              context.endDraftFor !== event.valueKey
                ? {
                    target: "clean",
                    context: { ...context, endDraft: null, endDraftFor: event.valueKey },
                  }
                : {},
          },
        },
      },
    },
  },
});
