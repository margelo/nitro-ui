#pragma once

#include <stdbool.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct SLNode* SLNodeRef;

typedef enum SLConstraintMode {
  SLMeasureUndefined = 0,
  SLMeasureExactly = 1,
  SLMeasureAtMost = 2,
} SLConstraintMode;

typedef enum SLEdge { SLLeft, SLRight, SLTop, SLBottom } SLEdge;
typedef enum SLFlexDirection { SLColumn, SLRow, SLRowReverse, SLColumnReverse } SLFlexDirection;
typedef enum SLAlignment { SLAlignAuto, SLAlignStretch, SLAlignStart, SLAlignEnd, SLAlignCenter, SLAlignBaseline } SLAlignment;
typedef enum SLJustification {
  SLJustifyStart,
  SLJustifyCenter,
  SLJustifyEnd,
  SLJustifySpaceBetween,
  SLJustifySpaceAround,
  SLJustifySpaceEvenly
} SLJustification;
typedef enum SLPositionType { SLAbsolute, SLRelative } SLPositionType;

typedef struct SLSize {
  float width, height;
} SLSize;
typedef struct SLFrame {
  float x, y, width, height;
} SLFrame;
typedef struct SLInsets {
  float top, right, bottom, left;
} SLInsets;
typedef SLSize (*SLMeasureCallback)(void* context, float width, SLConstraintMode widthMode, float height, SLConstraintMode heightMode);
typedef void (*SLFrameCallback)(void* context, float x, float y, float width, float height);

// A native view owns its node. Parent and sibling links are non-owning.
SLNodeRef SLCreate(float pixelsPerPoint);
void SLDestroy(SLNodeRef node);
void SLSetScale(SLNodeRef node, float pixelsPerPoint);
void SLSetMeasureCallback(SLNodeRef node, void* context, SLMeasureCallback callback);
void SLSetFrameCallback(SLNodeRef node, void* context, SLFrameCallback callback);
void SLMarkDirty(SLNodeRef node);
bool SLIsDirty(SLNodeRef node);
SLInsets SLGetInsets(SLNodeRef node);
SLFrame SLGetFrame(SLNodeRef node);

SLNodeRef SLNodeFromHandle(double pointerBits);
SLNodeRef SLNullNode(void);
SLNodeRef SLParent(SLNodeRef node);
SLNodeRef SLFirstChild(SLNodeRef node);
SLNodeRef SLNextSibling(SLNodeRef node);
size_t SLChildCount(SLNodeRef node);
void SLAppendChild(SLNodeRef parent, SLNodeRef child);
void SLInsertBefore(SLNodeRef parent, SLNodeRef child, SLNodeRef before);
void SLRemoveChild(SLNodeRef parent, SLNodeRef child);

// NaN denotes an intrinsic viewport dimension. Apply immediately after solving.
void SLSolve(SLNodeRef root, float width, float height);
void SLApplyLayout(SLNodeRef root);

// Dimensions, flex basis, insets and margins take NaN for auto.
void SLSetWidth(SLNodeRef node, float points);
void SLSetHeight(SLNodeRef node, float points);
void SLSetFlexGrow(SLNodeRef node, float value);
void SLSetFlexShrink(SLNodeRef node, float value);
void SLSetFlexBasis(SLNodeRef node, float points);
void SLSetFlexDirection(SLNodeRef node, SLFlexDirection direction);
void SLSetJustifyContent(SLNodeRef node, SLJustification justification);
void SLSetAlignItems(SLNodeRef node, SLAlignment alignment);
void SLSetAlignSelf(SLNodeRef node, SLAlignment alignment);
void SLSetPositionType(SLNodeRef node, SLPositionType type);
void SLSetInset(SLNodeRef node, SLEdge edge, float points);
void SLSetMargin(SLNodeRef node, SLEdge edge, float points);
void SLSetPadding(SLNodeRef node, SLEdge edge, float points);
void SLSetBorder(SLNodeRef node, SLEdge edge, float points);

#ifdef __cplusplus
}
#endif
