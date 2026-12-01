import { SkeletonComponent } from '@syncfusion/ej2-react-notifications';

// Placeholder for a region whose data has not arrived yet. Match the shapes to the content
// (a rectangle for a chart, text lines for a card). This does not replace the route indicator:
// a page change still shows the spinner and "Loading <page>…".
export function ContentSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-hidden="true">
      <SkeletonComponent shape="Rectangle" width="46%" height="16px" shimmerEffect="Wave" />
      {Array.from({ length: lines }, (_, index) => (
        <SkeletonComponent key={index} shape="Text" width="100%" height="12px" shimmerEffect="Wave" />
      ))}
    </div>
  );
}
