import { create } from "zustand";
import type { Task, TaskStatus, BoardState } from "@/types";

interface BoardStore {
  columns: BoardState;
  isDragging: boolean;
  setColumns: (columns: BoardState) => void;
  setIsDragging: (isDragging: boolean) => void;
  optimisticMove: (
    taskId: string,
    fromStatus: TaskStatus,
    toStatus: TaskStatus,
    toIndex: number
  ) => void;
  applyRealtimeUpdate: (task: Task) => void;
  applyRealtimeDelete: (taskId: string, status: TaskStatus) => void;
}

const EMPTY_BOARD: BoardState = {
  대기중: [],
  진행중: [],
  완료: [],
  보류: [],
};

export const useBoardStore = create<BoardStore>((set) => ({
  columns: EMPTY_BOARD,
  isDragging: false,

  setColumns: (columns) => set({ columns }),

  setIsDragging: (isDragging) => set({ isDragging }),

  optimisticMove: (taskId, fromStatus, toStatus, toIndex) =>
    set((state) => {
      const newColumns = {
        대기중: [...state.columns["대기중"]],
        진행중: [...state.columns["진행중"]],
        완료: [...state.columns["완료"]],
        보류: [...state.columns["보류"]],
      };

      // Find and remove task from source column
      const taskIndex = newColumns[fromStatus].findIndex((t) => t.id === taskId);
      if (taskIndex === -1) return state;

      const [task] = newColumns[fromStatus].splice(taskIndex, 1);

      // Insert into target column at index
      const updatedTask = { ...task, status: toStatus };
      newColumns[toStatus].splice(toIndex, 0, updatedTask);

      return { columns: newColumns };
    }),

  applyRealtimeUpdate: (task) =>
    set((state) => {
      const newColumns = {
        대기중: [...state.columns["대기중"]],
        진행중: [...state.columns["진행중"]],
        완료: [...state.columns["완료"]],
        보류: [...state.columns["보류"]],
      };

      // Remove existing entry from all columns
      for (const status of Object.keys(newColumns) as TaskStatus[]) {
        newColumns[status] = newColumns[status].filter((t) => t.id !== task.id);
      }

      // Insert in correct column by position
      const col = newColumns[task.status as TaskStatus];
      const insertIdx = col.findIndex((t) => t.position > task.position);
      if (insertIdx === -1) {
        col.push(task);
      } else {
        col.splice(insertIdx, 0, task);
      }

      return { columns: newColumns };
    }),

  applyRealtimeDelete: (taskId, status) =>
    set((state) => ({
      columns: {
        ...state.columns,
        [status]: state.columns[status].filter((t) => t.id !== taskId),
      },
    })),
}));
