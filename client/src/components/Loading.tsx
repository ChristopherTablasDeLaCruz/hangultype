export function Loading({ label }: { label: string }) {
  return (
    <div className="garden-loading" role="status">
      <span aria-hidden="true">
        <i>ㄱ</i>
        <i>ㅏ</i>
        <i>가</i>
      </span>
      {label}
    </div>
  );
}
