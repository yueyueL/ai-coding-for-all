import React, {type ReactNode, useEffect, useRef} from 'react';
import {
  useLockBodyScroll,
  useNavbarMobileSidebar,
} from '@docusaurus/theme-common/internal';
import NavbarMobileSidebarLayout from '@theme/Navbar/MobileSidebar/Layout';
import NavbarMobileSidebarHeader from '@theme/Navbar/MobileSidebar/Header';
import NavbarMobileSidebarPrimaryMenu from '@theme/Navbar/MobileSidebar/PrimaryMenu';
import NavbarMobileSidebarSecondaryMenu from '@theme/Navbar/MobileSidebar/SecondaryMenu';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const FOCUS_ENTRY_TIMEOUT_MS = 750;

function isActuallyVisible(element: HTMLElement): boolean {
  const style = window.getComputedStyle(element);
  return (
    style.visibility === 'visible' &&
    style.display !== 'none' &&
    element.getClientRects().length > 0
  );
}

function visibleFocusTargets(dialog: HTMLElement): HTMLElement[] {
  return [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(
    (element) =>
      element.getAttribute('aria-hidden') !== 'true' &&
      element.tabIndex >= 0 &&
      !element.closest('[inert]') &&
      isActuallyVisible(element),
  );
}

function backgroundElements(): HTMLElement[] {
  const root = document.getElementById('__docusaurus');
  const outsideNavbar = root
    ? [...root.children].filter(
        (element): element is HTMLElement =>
          element instanceof HTMLElement && element.tagName !== 'NAV',
      )
    : [];
  const navbarContent = document.querySelector<HTMLElement>('.navbar__inner');
  return navbarContent ? [...outsideNavbar, navbarContent] : outsideNavbar;
}

/**
 * The stock sidebar supplies responsive rendering and body locking. This
 * wrapper adds the modal behavior users expect from a drawer: focus enters it,
 * cannot escape by Tab, Escape dismisses it, the page is inert, and focus
 * returns to the exact element that opened it.
 */
export default function NavbarMobileSidebar(): ReactNode {
  const mobileSidebar = useNavbarMobileSidebar();
  const openerRef = useRef<HTMLElement | null>(null);
  useLockBodyScroll(mobileSidebar.shown);

  useEffect(() => {
    if (!mobileSidebar.shown) {
      return;
    }

    const active = document.activeElement;
    // iOS/WebKit does not focus a button when it is tapped. Its active
    // element can remain body, so remember the actual hamburger in that case.
    openerRef.current = active instanceof HTMLElement && active !== document.body
      ? active
      : document.querySelector<HTMLElement>('.navbar__toggle');
    const dialog = document.querySelector<HTMLElement>(
      '.navbar-sidebar[role="dialog"]',
    );
    if (!dialog) {
      return;
    }

    const inertState = backgroundElements().map((element) => ({
      element,
      previous: element.getAttribute('inert'),
    }));
    for (const {element} of inertState) {
      element.setAttribute('inert', '');
    }

    let focusFrame: number | undefined;
    let focusTimeout: number | undefined;
    let waitingForVisibility = true;

    const stopWaitingForVisibility = () => {
      waitingForVisibility = false;
      if (focusFrame !== undefined) {
        window.cancelAnimationFrame(focusFrame);
        focusFrame = undefined;
      }
      if (focusTimeout !== undefined) {
        window.clearTimeout(focusTimeout);
        focusTimeout = undefined;
      }
      dialog.removeEventListener('transitionend', handleTransitionEnd);
      dialog.removeEventListener('transitioncancel', handleTransitionEnd);
    };

    const focusVisibleTarget = (): boolean => {
      if (!isActuallyVisible(dialog)) {
        return false;
      }

      const closeButton = dialog.querySelector<HTMLElement>(
        '.navbar-sidebar__close',
      );
      const preferredTarget = closeButton ?? visibleFocusTargets(dialog)[0] ?? dialog;
      // Wait for the control itself. WebKit can expose the drawer before
      // its children become visible during the opening transition.
      if (!isActuallyVisible(preferredTarget)) return false;
      preferredTarget.focus();
      return document.activeElement === preferredTarget;
    };

    const pollForVisibility = () => {
      focusFrame = undefined;
      if (!waitingForVisibility) {
        return;
      }
      if (focusVisibleTarget()) {
        stopWaitingForVisibility();
      } else {
        focusFrame = window.requestAnimationFrame(pollForVisibility);
      }
    };

    function handleTransitionEnd(event: TransitionEvent): void {
      if (
        event.target === dialog &&
        waitingForVisibility &&
        focusVisibleTarget()
      ) {
        stopWaitingForVisibility();
      }
    }

    dialog.addEventListener('transitionend', handleTransitionEnd);
    dialog.addEventListener('transitioncancel', handleTransitionEnd);
    focusFrame = window.requestAnimationFrame(pollForVisibility);
    focusTimeout = window.setTimeout(() => {
      // Infima's current transition completes well inside this bound. The
      // final visibility-aware attempt covers throttled frames without ever
      // focusing a still-hidden control or leaving a polling loop behind.
      focusVisibleTarget();
      stopWaitingForVisibility();
    }, FOCUS_ENTRY_TIMEOUT_MS);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        mobileSidebar.toggle();
        return;
      }

      if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }

      const targets = visibleFocusTargets(dialog);
      if (targets.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      // Step through this modal's visible controls explicitly. Safari's
      // reduced keyboard navigation can otherwise skip every button or move
      // to browser chrome, even though each control accepts programmatic focus.
      const current = targets.indexOf(document.activeElement as HTMLElement);
      const next = current < 0
        ? (event.shiftKey ? targets.length - 1 : 0)
        : (current + (event.shiftKey ? -1 : 1) + targets.length) % targets.length;
      event.preventDefault();
      targets[next]!.focus();
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      stopWaitingForVisibility();
      document.removeEventListener('keydown', handleKeyDown, true);
      for (const {element, previous} of inertState) {
        if (previous === null) {
          element.removeAttribute('inert');
        } else {
          element.setAttribute('inert', previous);
        }
      }
      if (openerRef.current?.isConnected) {
        openerRef.current.focus();
      }
    };
  }, [mobileSidebar.shown, mobileSidebar.toggle]);

  if (!mobileSidebar.shouldRender) {
    return null;
  }

  return (
    <NavbarMobileSidebarLayout
      header={<NavbarMobileSidebarHeader />}
      primaryMenu={<NavbarMobileSidebarPrimaryMenu />}
      secondaryMenu={<NavbarMobileSidebarSecondaryMenu />}
    />
  );
}
