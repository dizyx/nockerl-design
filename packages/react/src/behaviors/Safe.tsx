/** Safe stands around one card of many. When that one falls over, it takes no other one with it, and not the page. It is an inner part of the widgets, and it is not published. */
import { Component } from 'react';
import type { ReactNode } from 'react';
import type { ComposeContract } from '../compose-contract.js';

export interface SafeProps {
  /** Whatever is new here gets another chance. */
  of: unknown;
  /** What stands there in place of it, with a way to try once more. */
  otherwise: (again: () => void) => ReactNode;
  children: ReactNode;
}

export class Safe extends Component<SafeProps, { hasFailed: boolean }> {
  override state = { hasFailed: false };
  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true };
  }
  override componentDidUpdate({ of }: SafeProps): void {
    if (this.state.hasFailed && of !== this.props.of) this.setState({ hasFailed: false });
  }
  override render(): ReactNode {
    return this.state.hasFailed ? this.props.otherwise(() => this.setState({ hasFailed: false })) : this.props.children;
  }
}

/** CONTAINER: anything can stand in it. */
export const compose = { slots: { default: { accepts: '*' } } } satisfies ComposeContract;

export default Safe;
