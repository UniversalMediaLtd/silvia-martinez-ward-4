let observedHeader;
const updateHeaderHeight = () => {
  document.documentElement.style.setProperty('--header-height', observedHeader.offsetHeight + 'px');
};
const headerObserver = new ResizeObserver(updateHeaderHeight);
function trackHeader(header) {
  if (header === observedHeader) return;
  headerObserver.disconnect();
  observedHeader = header;
  updateHeaderHeight();
  headerObserver.observe(header);
}
trackHeader(document.querySelector('header'));
