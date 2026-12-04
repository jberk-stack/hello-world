import type { WorkspaceRole } from '@grove/shared';

declare global {
  namespace App {
    interface Error {
      message: string;
      code?: string;
      requestId?: string;
    }

    interface Locals {
      sessionId: string | null;
      user: {
        readonly id: string;
        readonly email: string;
        readonly name: string;
        readonly avatarUrl: string | null;
      } | null;
      activeWorkspace: {
        readonly id: string;
        readonly name: string;
        readonly slug: string;
        readonly role: WorkspaceRole;
      } | null;
    }

    interface PageData {
      user: App.Locals['user'];
      activeWorkspace: App.Locals['activeWorkspace'];
    }
  }
}

export {};
