import Notice, { bodyStyle } from "@/design/notice/notice";

export default function NotFound() {
  return (
    <Notice title="That page does not exist">
      <p style={bodyStyle}>Check the address, or go back to the app.</p>
      <div style={{ marginTop: "auto", paddingTop: "28px" }}>
        <a className="btn btn-p" href="/app">
          Back to Arche
        </a>
      </div>
    </Notice>
  );
}
