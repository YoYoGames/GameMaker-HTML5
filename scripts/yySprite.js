// **********************************************************************************************************************
// 
// Copyright (c)2011, YoYo Games Ltd. All Rights reserved.
// 
// File:            yySprite.js
// Created:         19/02/2011
// Author:          Mike
// Project:         HTML5
// Description:     
// 
// Date				Version		BY		Comment
// ----------------------------------------------------------------------------------------------------------------------
// 19/02/2011		
// 
// **********************************************************************************************************************

var ePlaybackSpeedType_FramesPerSecond = 0,
	ePlaybackSpeedType_FramesPerGameFrame = 1,
    ePlaybackSpeedType_Max = 2;

var SKELETON_FRAMECOUNT = 2147483647;

var g_IgnoreCull = false;


function gpu_set_sprite_cull(_enable)
{
	g_IgnoreCull=yyGetBool(_enable)?false:true;
}

function gpu_get_sprite_cull()
{
	
	return g_IgnoreCull ? false:true;
}

/**
 * Type of collision check used for this sprite.
 * Keep in sync with GMSprite::CollisionType in GMAssetCompiler.
*/
var yySprite_CollisionType = {
	AXIS_ALIGNED_RECT: 0,  /**< Bounding box collision check. */
	PRECISE: 1,            /**< Precise per-pixel collision check using mask. */
	ROTATED_RECT: 2,       /**< Bounding box collision check (with rotation). */
	SPINE_MESH: 3,         /**< Spine collision mesh check. */
};


/** @constructor */
function ColVertPos()
{
	this.x=0;
	this.y=0;
};

/** @constructor */
function ColVertTex()
{
	this.u=0;
	this.v=0;
};


// #############################################################################################
/// Function:<summary>
///             simple rect
///          </summary>
// #############################################################################################
/** @constructor */
function    YYRECT()
{
    this.left = 0;
    this.top = 0;
    this.right = 0;
    this.bottom = 0;
};

// #############################################################################################
/// Function:<summary>
///             Copy the bounding box
///          </summary>
///
/// In:		 <param name="_bbox">Box to copy</param>
// #############################################################################################
YYRECT.prototype.Copy = function (_bbox) {
	this.left = _bbox.left;
	this.right = _bbox.right;
	this.top = _bbox.top;
	this.bottom = _bbox.bottom;
};

YYRECT.prototype.Intersection = function(r1, r2)
{
	var r = new YYRECT();
	r.left = Math.max(r1.left, r2.left);
	r.top = Math.max(r1.top, r2.top);
	r.right = Math.min(r1.right, r2.right);
	r.bottom = Math.min(r1.bottom, r2.bottom);
	return r;
};

YYRECT.prototype.GetWidth = function () {
	return this.right - this.left;
};

YYRECT.prototype.GetHeight = function () {
	return this.bottom - this.top;
};

// @if feature("sprites")
// #############################################################################################
/// Function:<summary>
///             Create a new SPRITE object
///          </summary>
// #############################################################################################
/** @constructor */
function    yySprite()
{
	//this.DrawSimple = Sprite_Draw_Simple;
	//this.DrawSimplePos = Sprite_Draw_Simple_Pos;
    //this.Draw = Sprite_Draw_Ex;
    //this.GetCollisionChecking = Sprite_GetCollisionChecking;
    //this.GetXOrigin = Sprite_GetXOrigin;
    //this.GetYOrigin = Sprite_GetYOrigin;
    //this.GetCount = Sprite_GetCount;
    //this.GetBoundingBox = Sprite_GetBoundingBox;
    //this.PreciseCollisionPoint = Sprite_PreciseCollisionPoint;
    //this.PreciseCollisionRectangle = Sprite_PreciseCollisionRectangle;
    //this.PreciseCollisionEllipse = Sprite_PreciseCollisionEllipse;
    //this.PreciseCollision = Sprite_PreciseCollision;

    this.__type = "[sprite]";
    this.pName = "sprite";
	this.width = 16;									// size of the subimages
	this.height = 16;
	this.bbox = new YYRECT;                             // The bounding box
	this.transparent = true;							// Whether transparent
	this.smooth = true;									// Whether to smooth the boundaries
	this.preload = true;								// Whether to preload the texture
	this.bboxmode = 0;									// Bounding box mode (0=automatic, 1=full, 2=manual)
	this.colcheck = yySprite_CollisionType.AXIS_ALIGNED_RECT;  // whether to prepare for precise collision checking
	this.xOrigin = 0;								    //origin of the sprite
	this.yOrigin = 0;
	
	this.copy = false; 								// is this a COPY of a sprite (so a custom image)

	this.numb = 0;										// number of subimages
	this.cullRadius = 8;								// cull radius (calculated at load)
	this.maskcreated = false;							// Whether the collision mask was created
	this.sepmasks = false;								// Whether the sub images have individual masks (or all use the same one).
	this.colmask = [];						            // Mask used for precise collision checking
	this.bitmaps = [];						            // the original bitmaps (device independent) in internal format
	this.ppTPE = [];								    // pointer to TPageEntry
	this.Masks = [];                                    // Masks
	this.playbackspeedtype = ePlaybackSpeedType_FramesPerSecond;
	this.playbackspeed = 30;

	this.sequence = null;						    // If present, we use sequence keyframe data for frame timing
	this.nineslicedata = null;
	this.m_LoadedFromChunk = false;
	this.m_LoadedFromIncludedFiles = false;

	this.m_VectorShapes = null;
	this.m_VectorShapeFrameIndices = null;
};
yySprite.prototype.GetCollisionChecking = function () { return this.colcheck === yySprite_CollisionType.PRECISE; };
yySprite.prototype.GetXOrigin = function () { return this.xOrigin; };
yySprite.prototype.GetYOrigin = function () { return this.yOrigin; };
yySprite.prototype.GetBoundingBox = function () { return this.bbox; };
yySprite.prototype.GetCount = function () { return this.numb; };


yySprite.prototype.GetWidth = function () { return this.width; };
yySprite.prototype.GetHeight = function () { return this.height; };
/** Truncates a floating point value into an integer. */
var __floatToInt = function (x) { return ~~x; };

/**
 * @param {spine.Skeleton} _skeleton
 *
 * @returns {[width: Number, height: Number]?}
 */
yySprite.prototype.GetSkeletonSpriteSize = function (_skeleton)
{
	// @if feature("spine")
	var bounds = new YYRECT();

	_skeleton.updateWorldTransform();

	if (this.GetSkeletonBounds(_skeleton, bounds))
	{
		var width  = __floatToInt(bounds.right - bounds.left + 0.5);
		var height = __floatToInt(bounds.bottom - bounds.top + 0.5);
		return [width, height];
	}

	var skins = _skeleton.data.skins;
	for (var i = 0; i < skins.length; ++i)
	{
		_skeleton.setSkin(skins[i]);
		_skeleton.updateWorldTransform();

		if (this.GetSkeletonBounds(_skeleton, bounds))
		{
			var width  = __floatToInt(bounds.right - bounds.left + 0.5);
			var height = __floatToInt(bounds.bottom - bounds.top + 0.5);
			return [width, height];
		}
	}
	// @endif
	return null;
};

yySprite.prototype.GetSkeletonSpriteBounds = function (_skeleton)
{
	// @if feature("spine")
	var bounds = new YYRECT();

	_skeleton.updateWorldTransform();

	if (this.GetSkeletonBounds(_skeleton, bounds))
	{
		return bounds;
	}

	var skins = _skeleton.data.skins;
	for (var i = 0; i < skins.length; ++i)
	{
		_skeleton.setSkin(skins[i]);
		_skeleton.updateWorldTransform();

		if (this.GetSkeletonBounds(_skeleton, bounds))
		{
			return bounds;
		}
	}
	// @endif
	return null;
};

/**
 * @param {spine.Skeleton} _skeleton
 * @param {YYRECT} _bounds
 *
 * @returns {Boolean}
 */
yySprite.prototype.GetSkeletonBounds = function (_skeleton, _bounds)
{
	var retval = false;
	// @if feature("spine")
	_bounds.left   = Number.MAX_SAFE_INTEGER;
	_bounds.top    = Number.MAX_SAFE_INTEGER;
	_bounds.right  = Number.MIN_SAFE_INTEGER;
	_bounds.bottom = Number.MIN_SAFE_INTEGER;

	var drawOrder = _skeleton.drawOrder;
	// var x = _skeleton.x, y = _skeleton.y;
	for (var i = 0; i < drawOrder.length; ++i)
	{
		var slot = drawOrder[i];
		if (slot.attachment)
		{
			if (slot.attachment instanceof spine.RegionAttachment)
			{
				var region = slot.attachment;

				var vertices = new Array(8);
				region.computeWorldVertices(slot.bone, vertices, 0, 2);

				for (var j = 0; j < 4; ++j)
				{
					var transformedX = vertices[(j * 2) + 0];
					var transformedY = vertices[(j * 2) + 1];

					_bounds.left   = __floatToInt(Math.min(_bounds.left,   transformedX));
					_bounds.right  = __floatToInt(Math.max(_bounds.right,  transformedX));
					_bounds.top    = __floatToInt(Math.min(_bounds.top,    transformedY));
					_bounds.bottom = __floatToInt(Math.max(_bounds.bottom, transformedY));

					retval = true;
				}
			}
			else if (slot.attachment instanceof spine.MeshAttachment)
			{
				var mesh = slot.attachment;

				var vertices = new Array(mesh.worldVerticesLength);
				mesh.computeWorldVertices(slot, 0, mesh.worldVerticesLength, vertices, 0, 2);

				var numVerts = mesh.worldVerticesLength >> 1;
				for (var j = 0; j < numVerts; ++j)
				{
					var transformedX = vertices[(j * 2) + 0];
					var transformedY = vertices[(j * 2) + 1];

					_bounds.left   = __floatToInt(Math.min(_bounds.left,   transformedX));
					_bounds.right  = __floatToInt(Math.max(_bounds.right,  transformedX));
					_bounds.top    = __floatToInt(Math.min(_bounds.top,    transformedY));
					_bounds.bottom = __floatToInt(Math.max(_bounds.bottom, transformedY));

					retval = true;
				}
			}
		}
	}
	// @endif spine
	return retval;
};

yySprite.prototype.SetBoundingBoxMode = function(bboxmode)
{
	if(bboxmode < 0 || bboxmode > 3)
	{
		return;
	}

	if(bboxmode == this.bboxmode)
	{
		return;
	}

	this.bboxmode = bboxmode;	
	this.MarkInstancesAsDirty();
};

yySprite.prototype.SetBoundingBox = function(bbox)
{
	if (this.bboxmode != 2 /* bboxmode_manual */)
	{
		return;
	}

	if (bbox.left != this.bbox.left || bbox.right != this.bbox.right || bbox.top != this.bbox.top || bbox.bottom != this.bbox.bottom)
	{
		this.bbox.left   = bbox.left;
		this.bbox.right  = bbox.right;
		this.bbox.top    = bbox.top;
		this.bbox.bottom = bbox.bottom;

		this.MarkInstancesAsDirty();
	}
};

yySprite.prototype.ComputeBoundingBox = function(_tolerance)
{
	if (this.bboxmode == 0 /* bboxmode_automatic */)
	{
		// precise mode (should really look at the mask and get the bounds...)
		var lleft = 100000;
		var rright = -100000;
		var ttop = 100000;
		var bbottom  = -100000;


		for (var i = 0; i < this.numb; i++)
		{
			var _pTPE = this.ppTPE[i];
			var pByteData = Graphics_ExtractImageBytes(_pTPE);
			var index = 0;
			for (var k = 0; k < _pTPE.oh; k++)
			{
				for (var j = 0; j < _pTPE.ow; j++)
				{
					var index =((k*_pTPE.ow +j)*4)+3;
					if(index<pByteData.length)
					{
						if (pByteData[index] > _tolerance)
						{
							if(j<lleft)
								lleft = j;
							if(j>rright)
								rright = j;
							if(k<ttop)
								ttop = k;
							if(k>bbottom)
								bbottom = k;
						}
					}
				}
			}
		}
		if(lleft==0x7FFFFFFF) //No valid pixels
		{
			this.bbox.left = 0;
			this.bbox.right =0;
			this.bbox.top = 0;
			this.bbox.bottom = 0;
		}
		else
		{
			this.bbox.left = lleft;
			this.bbox.right =rright;
			this.bbox.top = ttop;
			this.bbox.bottom = bbottom;
		}
	}
	else if (this.bboxmode == 1 /* bboxmode_fullimage */)
	{
		if (this.m_skeletonSprite)
		{
			var bounds = this.GetSkeletonSpriteBounds((new yySkeletonInstance(this.m_skeletonSprite)).m_skeleton);
			if(bounds)
			{
				this.bbox = bounds;

				/* Flip bounding box around origin on Y axis to match our co-ordinate space. */
				this.bbox.top *= -1.0;
				this.bbox.bottom *= -1.0;
			}
		}
		else{
			this.bbox.left = 0;
			this.bbox.right = this.width;
			this.bbox.top = 0;
			this.bbox.bottom = this.height;
		}
	}
};

yySprite.prototype.GetScaledBoundingBox = function(_xscale, _yscale)
{
	var i;
	var scaledBB = new YYRECT;

	var abs_xscale = Math.abs(_xscale);
	var abs_yscale = Math.abs(_yscale);

	// First make bounds exclusive rather than inclusive
	// Much easier to deal with
	var tempBB = new YYRECT;
	tempBB.left = this.bbox.left;
	tempBB.right = this.bbox.right + 1;	
	tempBB.top = this.bbox.top;
	tempBB.bottom = this.bbox.bottom + 1;
	
	// @if feature("nineslice")
	if ((this.nineslicedata != null) && (this.nineslicedata.GetEnabled()))
	{		
		// If bounding box covers entire sprite then we don't need to do anything clever
		if ((tempBB.left == 0) && (tempBB.top == 0) && (tempBB.right == this.width) && (tempBB.bottom == this.height))
		{			
			scaledBB.left = 0;
			scaledBB.top = 0;
			scaledBB.right = tempBB.right * abs_xscale;
			scaledBB.bottom = tempBB.bottom * abs_yscale;
		}
		else
		{
			var scaledSpriteWidth = this.width * abs_xscale;
			var scaledSpriteHeight = this.height * abs_yscale;

			var sliceLeftWidth = this.nineslicedata.GetLeft();	
			var origSliceMidWidth = (this.width - this.nineslicedata.GetRight()) - this.nineslicedata.GetLeft();
			var sliceMidWidth = origSliceMidWidth;
			var sliceRightWidth = this.nineslicedata.GetRight();
			var sliceTopHeight = this.nineslicedata.GetTop();
			var origSliceMidHeight = (this.height - this.nineslicedata.GetBottom()) - this.nineslicedata.GetTop();
			var sliceMidHeight = origSliceMidHeight;
			var sliceBottomHeight = this.nineslicedata.GetBottom();			

			if (scaledSpriteWidth < sliceLeftWidth)
			{
				sliceLeftWidth = scaledSpriteWidth;
				sliceMidWidth = 0.0;
				sliceRightWidth = 0.0;
			}
			else if (scaledSpriteWidth < (sliceLeftWidth + sliceRightWidth))
			{
				sliceMidWidth = 0.0;
				sliceRightWidth = scaledSpriteWidth - sliceLeftWidth;
			}
			else
			{
				sliceMidWidth = scaledSpriteWidth - (sliceLeftWidth + sliceRightWidth);
			}			

			if (scaledSpriteHeight < sliceTopHeight)
			{
				sliceTopHeight = scaledSpriteHeight;
				sliceMidHeight = 0.0;
				sliceBottomHeight = 0.0;
			}
			else if (scaledSpriteHeight < (sliceTopHeight + sliceBottomHeight))
			{
				sliceMidHeight = 0.0;
				sliceBottomHeight = scaledSpriteHeight - sliceTopHeight;
			}
			else
			{
				sliceMidHeight = scaledSpriteHeight - (sliceTopHeight + sliceBottomHeight);
			}

			var vertsegstouched = [];
			var horizsegstouched = [];
			var numvertsegstouched = 0;
			var numhorizsegstouched = 0;

			if ((tempBB.left < this.nineslicedata.GetLeft()) && (tempBB.right > 0))
				horizsegstouched[numhorizsegstouched++] = NINESLICE_LEFT;

			if ((tempBB.left < (this.width - this.nineslicedata.GetRight())) && (tempBB.right > this.nineslicedata.GetLeft()))
				horizsegstouched[numhorizsegstouched++] = NINESLICE_CENTRE;

			if ((tempBB.left < this.width) && (tempBB.right > (this.width - this.nineslicedata.GetRight())))
				horizsegstouched[numhorizsegstouched++] = NINESLICE_RIGHT;


			if ((tempBB.top < this.nineslicedata.GetTop()) && (tempBB.bottom > 0))
				vertsegstouched[numvertsegstouched++] = NINESLICE_TOP;

			if ((tempBB.top < (this.height - this.nineslicedata.GetBottom())) && (tempBB.bottom > this.nineslicedata.GetTop()))
				vertsegstouched[numvertsegstouched++] = NINESLICE_CENTRE;

			if ((tempBB.top < this.height) && (tempBB.bottom > (this.height - this.nineslicedata.GetBottom())))
				vertsegstouched[numvertsegstouched++] = NINESLICE_BOTTOM;

			var allhorizstretch = true;
			for (i = 0; i < numhorizsegstouched; i++)
			{
				if (this.nineslicedata.GetTilemode(horizsegstouched[i]) != NINESLICE_TILE_STRETCH)
				{
					allhorizstretch = false;
					break;
				}
			}

			var allvertstretch = true;
			for (i = 0; i < numvertsegstouched; i++)
			{
				if (this.nineslicedata.GetTilemode(vertsegstouched[i]) != NINESLICE_TILE_STRETCH)
				{
					allvertstretch = false;
					break;
				}
			}
			
			// Work out what segments the bounding box straddles
			if (tempBB.left <= this.nineslicedata.GetLeft())
				scaledBB.left = tempBB.left;									// if we're in the left segment the value is unchanged
			else if (tempBB.left >= ((this.width - this.nineslicedata.GetRight())))
				scaledBB.left = sliceLeftWidth + sliceMidWidth + (tempBB.left - (this.width - this.nineslicedata.GetRight()));	// if we're in the right segment the value has the same position relative to the right edge
			else
			{
				// If we're in the middle column we've got a bit more work to do
				// We need to see which of the top, middle and bottom segments are touched by the bounding box
				// then look at the tile modes of those touched segments and figure out the minimum x value
				// that satisfies each tile mode
															
				if (allvertstretch)	// Fast path
				{
					var ratio = (tempBB.left - this.nineslicedata.GetLeft()) / origSliceMidWidth;
					scaledBB.left = sliceLeftWidth + (sliceMidWidth * ratio);
				}
				else
				{					
					var minX = Number.MAX_SAFE_INTEGER;

					for (i = 0; i < numvertsegstouched; i++)
					{
						var tilemode = this.nineslicedata.GetTilemode(vertsegstouched[i]);
						switch (tilemode)
						{
							case NINESLICE_TILE_STRETCH:
							case NINESLICE_TILE_HIDE:
							{
								var ratio = (tempBB.left - this.nineslicedata.GetLeft()) / origSliceMidWidth;
								minX = yymin(minX, sliceLeftWidth + (sliceMidWidth * ratio));
							} break;

							case NINESLICE_TILE_REPEAT:
							case NINESLICE_TILE_MIRROR:
							case NINESLICE_TILE_BLANKREPEAT:
							{
								var bbleft = yymin(tempBB.left, sliceLeftWidth + sliceMidWidth);
								minX = yymin(minX, bbleft);
							} break;
						}
					}

					scaledBB.left = minX;
				}				
			}

			if (tempBB.right <= this.nineslicedata.GetLeft())
				scaledBB.right = tempBB.right;									// if we're in the left segment the value is unchanged
			else if (tempBB.right >= ((this.width - this.nineslicedata.GetRight())))
				scaledBB.right = sliceLeftWidth + sliceMidWidth + (tempBB.right - (this.width - this.nineslicedata.GetRight()));	// if we're in the right segment the value has the same position relative to the right edge
			else
			{
				// If we're in the middle column we've got a bit more work to do
				// We need to see which of the top, middle and bottom segments are touched by the bounding box
				// then look at the tile modes of those touched segments and figure out the maximum x value
				// that satisfies each tile mode

				if (allvertstretch)	// Fast path
				{
					var ratio = (tempBB.right - this.nineslicedata.GetLeft()) / origSliceMidWidth;
					scaledBB.right = sliceLeftWidth + (sliceMidWidth * ratio);
				}
				else
				{					
					var maxX = Number.MIN_SAFE_INTEGER;// yymin(tempBB.right, sliceLeftWidth + sliceMidWidth);

					for (i = 0; i < numvertsegstouched; i++)
					{
						var tilemode = this.nineslicedata.GetTilemode(vertsegstouched[i]);
						switch (tilemode)
						{
							case NINESLICE_TILE_STRETCH:
							case NINESLICE_TILE_HIDE:
							{
								var ratio = (tempBB.right - this.nineslicedata.GetLeft()) / origSliceMidWidth;
								maxX = yymax(maxX, sliceLeftWidth + (sliceMidWidth * ratio));
							} break;

							case NINESLICE_TILE_REPEAT:
							case NINESLICE_TILE_MIRROR:
							case NINESLICE_TILE_BLANKREPEAT:
							{
								// Work out how many repeats we have				
								var numRepeats = 0.0;
								if (origSliceMidWidth > 0)
								{
									numRepeats = sliceMidWidth / origSliceMidWidth;
								}

								if ((numRepeats > 1.0) && (tilemode != NINESLICE_TILE_BLANKREPEAT))
								{
									var numfullrepeats = ceil(numRepeats);

									var maxright = sliceLeftWidth + sliceMidWidth;
									var leftmargin = tempBB.left - sliceLeftWidth;
									var rightmargin = (sliceLeftWidth + origSliceMidWidth) - tempBB.right;

									var repeatbase = sliceLeftWidth + (origSliceMidWidth * (numfullrepeats - 1));

									var bbright;
									if (tilemode == NINESLICE_TILE_REPEAT)
									{											
										bbright = repeatbase - rightmargin;
										if ((repeatbase + leftmargin) < maxright)
										{											
											bbright += origSliceMidWidth;
										}										
									}
									else
									{
										// mirrored repeat	
										var margin1, margin2;
										if ((~~numfullrepeats & 1) == 0)
										{
											margin1 = rightmargin;
											margin2 = leftmargin;											
										}
										else
										{
											margin1 = leftmargin;
											margin2 = rightmargin;											
										}							
										
										if ((repeatbase + margin1) < maxright)
										{
											bbright = (repeatbase + origSliceMidWidth) - margin2;
										}										
										else
										{
											bbright = repeatbase - margin1;
										}																		
									}

									bbright = yymin(bbright, maxright);

									maxX = yymax(maxX, bbright);
								}
								else
								{
									var bbright = yymin(tempBB.right, sliceLeftWidth + sliceMidWidth);
									maxX = yymax(maxX, bbright);
								}
							} break;
						}
					}

					scaledBB.right = maxX;
				}
			}

			if (tempBB.top <= this.nineslicedata.GetTop())
				scaledBB.top = tempBB.top;									// if we're in the top segment the value is unchanged
			else if (tempBB.top >= ((this.height - this.nineslicedata.GetBottom())))
				scaledBB.top = sliceTopHeight + sliceMidHeight + (tempBB.top - (this.height - this.nineslicedata.GetBottom()));	// if we're in the bottom segment the value has the same position relative to the bottom edge
			else
			{
				// If we're in the middle row we've got a bit more work to do
				// We need to see which of the left, middle and right segments are touched by the bounding box
				// then look at the tile modes of those touched segments and figure out the minimum y value
				// that satisfies each tile mode
				if (allhorizstretch)	// Fast path
				{
					var ratio = (tempBB.top - this.nineslicedata.GetTop()) / origSliceMidHeight;
					scaledBB.top = sliceTopHeight + (sliceMidHeight * ratio);
				}
				else
				{
					var minY = Number.MAX_SAFE_INTEGER;

					for (i = 0; i < numhorizsegstouched; i++)
					{
						var tilemode = this.nineslicedata.GetTilemode(horizsegstouched[i]);
						switch (tilemode)
						{
							case NINESLICE_TILE_STRETCH:
							case NINESLICE_TILE_HIDE:
							{
								var ratio = (tempBB.top - this.nineslicedata.GetTop()) / origSliceMidHeight;
								minY = yymin(minY, sliceTopHeight + (sliceMidHeight * ratio));
							} break;

							case NINESLICE_TILE_REPEAT:
							case NINESLICE_TILE_MIRROR:
							case NINESLICE_TILE_BLANKREPEAT:
							{
								var bbtop = yymin(tempBB.top, sliceTopHeight + sliceMidHeight);
								minY = yymin(minY, bbtop);
							} break;
						}
					}

					scaledBB.top = minY;
				}
			}

			if (tempBB.bottom <= this.nineslicedata.GetTop())
				scaledBB.bottom = tempBB.bottom;									// if we're in the top segment the value is unchanged
			else if (tempBB.bottom >= ((this.height - this.nineslicedata.GetBottom())))
				scaledBB.bottom = sliceTopHeight + sliceMidHeight + (tempBB.bottom - (this.height - this.nineslicedata.GetBottom()));	// if we're in the bottom segment the value has the same position relative to the bottom edge
			else
			{
				// If we're in the middle row we've got a bit more work to do
				// We need to see which of the left, middle and right segments are touched by the bounding box
				// then look at the tile modes of those touched segments and figure out the maximum y value
				// that satisfies each tile mode

				if (allhorizstretch)	// Fast path
				{
					var ratio = (tempBB.bottom - this.nineslicedata.GetTop()) / origSliceMidHeight;
					scaledBB.bottom = sliceTopHeight + (sliceMidHeight * ratio);
				}
				else
				{
					var maxY = Number.MIN_SAFE_INTEGER;// yymin(tempBB.bottom, sliceTopHeight + sliceMidHeight);

					for (i = 0; i < numhorizsegstouched; i++)
					{
						var tilemode = this.nineslicedata.GetTilemode(horizsegstouched[i]);
						switch (tilemode)
						{
							case NINESLICE_TILE_STRETCH:
							case NINESLICE_TILE_HIDE:
							{
								var ratio = (tempBB.bottom - this.nineslicedata.GetTop()) / origSliceMidHeight;
								maxY = yymax(maxY, sliceTopHeight + (sliceMidHeight * ratio));
							} break;

							case NINESLICE_TILE_REPEAT:
							case NINESLICE_TILE_MIRROR:
							case NINESLICE_TILE_BLANKREPEAT:
							{
								// Work out how many repeats we have				
								var numRepeats = 0.0;
								if (origSliceMidHeight > 0)
								{
									numRepeats = sliceMidHeight / origSliceMidHeight;
								}

								if ((numRepeats > 1.0) && (tilemode != NINESLICE_TILE_BLANKREPEAT))	
								{
									var numfullrepeats = ceil(numRepeats);

									var maxbottom = sliceTopHeight + sliceMidHeight;
									var topmargin = tempBB.top - sliceTopHeight;
									var bottommargin = (sliceTopHeight + origSliceMidHeight) - tempBB.bottom;

									var repeatbase = sliceTopHeight + (origSliceMidHeight * (numfullrepeats - 1));

									var bbbottom;
									if (tilemode == NINESLICE_TILE_REPEAT)
									{																				
										bbbottom = repeatbase - bottommargin;
										if ((repeatbase + topmargin) < maxbottom)
										{
											bbbottom += origSliceMidHeight;
										}
									}
									else
									{
										// mirrored repeat
										var margin1, margin2;
										if ((~~numfullrepeats & 1) == 0)
										{
											margin1 = bottommargin;
											margin2 = topmargin;
										}
										else
										{
											margin1 = topmargin;
											margin2 = bottommargin;
										}

										if ((repeatbase + margin1) < maxbottom)
										{
											bbbottom = (repeatbase + origSliceMidHeight) - margin2;
										}
										else
										{
											bbbottom = repeatbase - margin1;
										}
									}

									bbbottom = yymin(bbbottom, maxbottom);

									maxY = yymax(maxY, bbbottom);
								}
								else
								{
									var bbbottom = yymin(tempBB.bottom, sliceTopHeight + sliceMidHeight);
									maxY = yymax(maxY, bbbottom);
								}
							} break;
						}
					}

					scaledBB.bottom = maxY;
				}
			}

			// Clamp
			scaledBB.left = yymin(scaledBB.left, scaledSpriteWidth);
			scaledBB.right = yymin(scaledBB.right, scaledSpriteWidth);

			scaledBB.top = yymin(scaledBB.top, scaledSpriteHeight);
			scaledBB.bottom = yymin(scaledBB.bottom, scaledSpriteHeight);
		}

		// Offset by scaled origin (mapped through the slices in the same way as drawing). With the legacy option the origin
		// keeps its original expression, so the result is bit-for-bit what it was
		var scaledXOrigin = g_Legacy_NineSlice_Origin ? (this.xOrigin * abs_xscale) : this.nineslicedata.GetScaledOriginX(this.xOrigin, this.width, this.width * abs_xscale);
		var scaledYOrigin = g_Legacy_NineSlice_Origin ? (this.yOrigin * abs_yscale) : this.nineslicedata.GetScaledOriginY(this.yOrigin, this.height, this.height * abs_yscale);

		scaledBB.left -= scaledXOrigin;
		scaledBB.right -= scaledXOrigin;

		scaledBB.top -= scaledYOrigin;
		scaledBB.bottom -= scaledYOrigin;		
	} else // ->
	// @endif nineslice
	{
		scaledBB.left = (tempBB.left - this.xOrigin) * abs_xscale;
		scaledBB.right = (tempBB.right - this.xOrigin) * abs_xscale;		

		scaledBB.top = (tempBB.top - this.yOrigin) * abs_yscale;
		scaledBB.bottom = (tempBB.bottom - this.yOrigin) * abs_yscale;		
	}

	// Finally, flip according to scale sign
	if (_xscale < 0.0)
	{
		scaledBB.left = -scaledBB.left;
		scaledBB.right = -scaledBB.right;
	}

	if (_yscale < 0.0)
	{
		scaledBB.top = -scaledBB.top;
		scaledBB.bottom = -scaledBB.bottom;
	}

	if (scaledBB.left > scaledBB.right)
	{
		var tempval = scaledBB.left;
		scaledBB.left = scaledBB.right;
		scaledBB.right = tempval;
	}

	if (scaledBB.top > scaledBB.bottom)
	{
		var tempval = scaledBB.top;
		scaledBB.top = scaledBB.bottom;
		scaledBB.bottom = tempval;
	}

	// Finally subtract 1 to undo the one-pixel expansion we added at the start
	scaledBB.right -= 1;
	scaledBB.bottom -= 1;

	return scaledBB;
};


// #############################################################################################
/// Property: <summary>
///           	Calculate the cull radius
///           </summary>
// #############################################################################################
yySprite.prototype.CalcCullRadius = function () {
	// calculate the cull Radius
	var yorigSQ = (this.yOrigin * this.yOrigin);
	var xorigSQ = (this.xOrigin * this.xOrigin);
	var rorigSQ = (this.width - this.xOrigin) * (this.width - this.xOrigin);
	var borigSQ = (this.height - this.yOrigin) * (this.height - this.yOrigin);
	var TLRadius = ~ ~ceil(sqrt(xorigSQ + yorigSQ));
	var TRRadius = ~ ~ceil(sqrt(rorigSQ + yorigSQ));
	var BLRadius = ~ ~ceil(sqrt(xorigSQ + borigSQ));
	var BRRadius = ~ ~ceil(sqrt(rorigSQ + borigSQ));

	this.cullRadius = yymax(TLRadius, yymax(TRRadius, yymax(BLRadius, BRRadius)));
};


// #############################################################################################
/// Property: <summary>
///           	Build SWF data associated with the sprite
///           </summary>
// #############################################################################################
yySprite.prototype.BuildSWFData = function (_swfIndex, _xo, _yo) {
	// @if feature("swf")
    try {
        if (g_pSpriteManager.swfSpriteData !== undefined) {
        
            var littleEndian = true;
            var byteOffset = 0;
            var swfArrayBuffer = g_pSpriteManager.swfSpriteData[_swfIndex];
            
            var dataView = new DataView(swfArrayBuffer);
            if (dataView !== undefined) {                        
            
                // Read in the header details            
                var JPEGTableSize = dataView.getInt32(byteOffset, littleEndian);
                // Check for the version bit used by C++ runner
                var SWF_EXT_FLAG = (1 << 31);
                if ((JPEGTableSize & SWF_EXT_FLAG) != 0) {
                
                    JPEGTableSize &= (~SWF_EXT_FLAG);
                    // Skip over the version encoded since we already had backwards compatibility in the html5 header :s
                    byteOffset += 4; 
                }
                byteOffset += 4;
                
                var pJPEGTables = null;            
                if (JPEGTableSize > 0)
                {
                    pJPEGTables = new Uint8Array(swfArrayBuffer, byteOffset, JPEGTableSize);
                    byteOffset += ((JPEGTableSize + 3) & ~3);
                }

                var numDictionaryItems = dataView.getUint32(byteOffset, littleEndian);
                byteOffset += 4;

                // Read in shape data from the dictionary
                this.SWFDictionaryItems = [];
                for (var i = 0; i < numDictionaryItems; i++) {
        
                    var type = dataView.getInt32(byteOffset, littleEndian);
                    byteOffset += 4;        
                    var id = dataView.getInt32(byteOffset, littleEndian);
                    byteOffset += 4;
                    
                    var pShape = null;
                    if (type === eDIType_Shape) {
                        pShape = new yySWFShape(type, id);
                        byteOffset = pShape.BuildShapeData(dataView, byteOffset, littleEndian, this.SWFDictionaryItems, false);
                    }
                    else if (type === eDIType_Bitmap) {
                        pShape = new yySWFBitmap(type, id);
                        byteOffset = pShape.BuildBitmapData(swfArrayBuffer, dataView, byteOffset, littleEndian, pJPEGTables);
                    }
                    else {                    
                        pShape = { type: eDIType_Invalid, id: id };
                    }
                    this.SWFDictionaryItems.push(pShape);
                }
                
                // Read in the timeline data
                this.SWFTimeline = new yySWFTimeline();
                byteOffset = this.SWFTimeline.BuildTimelineData(dataView, byteOffset, littleEndian);
                
                // Sort out any collision masks
                if (this.SWFTimeline.collisionMaskHeader.numCollisionMasks > 0) {
					byteOffset = this.SetupSWFCollisionMasks(dataView, byteOffset, littleEndian);
					
					if (!this.m_LoadedFromChunk) {
                        this.colcheck = yySprite_CollisionType.PRECISE;
                    }
                }
                else {
                    this.width = this.SWFTimeline.maxX;
                    this.height = this.SWFTimeline.maxY;

                    if (!this.m_LoadedFromChunk) {
                        this.colcheck = yySprite_CollisionType.AXIS_ALIGNED_RECT;
                    }
				}
				
				if(!this.m_LoadedFromChunk)
				{
                	this.bboxmode = 0;
					this.preload = true;
				}
                
                if (!this.m_LoadedFromChunk && this.colcheck === yySprite_CollisionType.AXIS_ALIGNED_RECT) {
                    this.bbox.left = this.SWFTimeline.minX;
		            this.bbox.right = this.SWFTimeline.maxX;
		            this.bbox.top = this.SWFTimeline.minY;
		            this.bbox.bottom = this.SWFTimeline.maxY;
		            this.xOrigin = _xo;
		            this.yOrigin = _yo;
                }                
                // i_numb = m_SWF_Timeline->numFrames;                
                this.CalcCullRadius();                
                this.SetSWFDrawRoutines();                	
            }
        }
    }
    catch (e) {
        debug("Cannot build SWF data " + e.message);
    }
	// @endif
};

yySprite.prototype.SetupSWFAndVectorCollisionMasks = function (_dataView, _byteOffset, _littleEndian, _maskWidth, _maskHeight, _numCollisionMasks) {
	// @if feature("swf")

	// Dispose of the original collision mask
    this.colmask = [];
    
    // Set the w/h of the sprite according to the collision mask header of the timeline
    this.width = _maskWidth;
	this.height = _maskHeight;
	
	// shorthand this
	var numCollisionMasks = _numCollisionMasks;



    // Load in the new collision mask	    
	for (var i = 0; i < numCollisionMasks; i++)
	{
		var colMaskSize = _dataView.getInt32(_byteOffset, _littleEndian);
		_byteOffset += 4;
				
		var offsetStore = _byteOffset;

        // Decompress the RLE mask
        var maskEntry = 0;
        var mask = [];
        for (var j = 0; j < colMaskSize; j++) {
        
            var headerByte = _dataView.getUint8(_byteOffset, _littleEndian);
            _byteOffset += 1;
            
            var writeVal = ((headerByte) & 0x80) != 0 ? true : false;
		    var runlength = ((headerByte) & 0x7f) + 1;
		    for (var k = 0; k < runlength; k++)
		    {
		    	mask[maskEntry++] = writeVal;
		    }		    
		}
        //var u8mask = new Uint8Array(mask.length);
        //for (var k = 0; k < mask.length; ++k)
        //    u8mask[k] = mask[k];
        //this.colmask[i] = u8mask;
		
		var pByteData = mask;

		var bwidth = this.bbox.right - this.bbox.left + 1; 
		var mwidth = (bwidth + 7) >> 3; 
		var ht = this.bbox.bottom - this.bbox.top + 1; 
	
		// get the image bytes
		var wh = ht * mwidth;
		var pData = new Uint8Array(wh);
		for(var j=0;j<wh;j++) pData[j] = 0;	// clear the array
	
	

	
		var index = 0;
		var _tolerance =0; //Doesn't seem to have a setting for this here

		var validlength = pByteData.length ;
		
		for (var k = 0; k <= ht - 1; k++)
		{
			for (var j = 0; j < mwidth; j++)
			{
				var targ = 0;
				var baseindex = (((k  * mwidth) + j) * 8);
				if ((baseindex + 0 < validlength) && (pByteData[baseindex + 0] ) == true )targ |= (1 << 7);
				if ((baseindex + 1 < validlength) && (pByteData[baseindex + 1] ) == true )targ |= (1 << 6);
				if ((baseindex + 2 < validlength) && (pByteData[baseindex + 2] ) == true )targ |= (1 << 5);
				if ((baseindex + 3 < validlength) && (pByteData[baseindex + 3] ) == true )targ |= (1 << 4);
				if ((baseindex + 4 < validlength) && (pByteData[baseindex + 4] ) == true )targ |= (1 << 3);
				if ((baseindex + 5 < validlength) && (pByteData[baseindex + 5] ) == true )targ |= (1 << 2);
				if ((baseindex + 6 < validlength) && (pByteData[baseindex + 6] ) == true )targ |= (1 << 1);
				if ((baseindex + 7 < validlength) && (pByteData[baseindex + 7] ) == true )targ |= (1 << 0);

				pData[j + (k * mwidth)] = targ;
			}
		}
	
		this.colmask[i] = pData;

		// Increment, taking alignment into account
	    _byteOffset = offsetStore + ((colMaskSize + 3) & ~3);
	}
	

	this.maskcreated = true;	
	// @endif swf
	return _byteOffset;
};

// #############################################################################################
/// Function:<summary>
///          	Setup collision masks for an SWF
///          </summary>
// #############################################################################################
yySprite.prototype.SetupSWFCollisionMasks = function (_dataView, _byteOffset, _littleEndian) {
	// @if feature("swf")
    if (this.colcheck !== yySprite_CollisionType.PRECISE) {
        return;
    }

	_byteOffset = this.SetupSWFAndVectorCollisionMasks(_dataView,
		_byteOffset,
		_littleEndian,
		this.SWFTimeline.collisionMaskHeader.maskWidth,
		this.SWFTimeline.collisionMaskHeader.maskHeight,
		this.SWFTimeline.collisionMaskHeader.numCollisionMasks);

	// @endif swf
	return _byteOffset;    
};


// #############################################################################################
/// Function:<summary>
///          	Setup collision masks for a vector sprite
///          </summary>
// #############################################################################################
yySprite.prototype.SetupVectorCollisionMasks = function (_dataView, _byteOffset, _littleEndian) {
	// @if feature("swf")

	// Read out collision masks header
	var numCollisionMasks, maskWidth, maskHeight;	
	numCollisionMasks = _dataView.getInt32(_byteOffset, _littleEndian);
	_byteOffset+=4;
	maskWidth = _dataView.getInt32(_byteOffset, _littleEndian);
	_byteOffset+=4;
	maskHeight = _dataView.getInt32(_byteOffset, _littleEndian);
	_byteOffset+=4;

	if ((this.colcheck === yySprite_CollisionType.PRECISE) && (numCollisionMasks > 0))
	{
		_byteOffset = this.SetupSWFAndVectorCollisionMasks(_dataView,
			_byteOffset,
			_littleEndian,
			maskWidth,
			maskHeight,
			numCollisionMasks);

		if (!this.m_LoadedFromChunk) {
			this.colcheck = yySprite_CollisionType.PRECISE;
		}
	}
	else
	{
		if (this.m_VectorShapes.length > 0)
		{
			this.width = this.m_VectorShapes[0].maxX - this.m_VectorShapes[0].minX;
			this.height = this.m_VectorShapes[0].maxY - this.m_VectorShapes[0].minY;

			for(var i = 1; i < this.m_VectorShapes.length; i++)
			{
				this.width = yymax(this.width, (this.m_VectorShapes[i].maxX - this.m_VectorShapes[i].minX));
				this.height = yymax(this.height, (this.m_VectorShapes[i].maxY - this.m_VectorShapes[i].minY));
			}
		}		

		if (!this.m_LoadedFromChunk) {
			this.colcheck = yySprite_CollisionType.AXIS_ALIGNED_RECT;
		}
	}

	// @endif swf
	return _byteOffset;    
};

// #############################################################################################
/// Function:<summary>
///          	Re-direct draw routines to those that draw SWFs for the sprite
///          </summary>
// #############################################################################################
yySprite.prototype.SetSWFDrawRoutines = function () {
	// @if feature("swf")
    this.Draw = function (_ind, _x, _y, _xscale, _yscale, _angle, _colour, _alpha) {    
	    Graphics_SWFDraw(
	        this.SWFDictionaryItems, this.SWFTimeline, _ind, this.xOrigin, this.yOrigin, _x, _y, _xscale, _yscale, _angle, _colour, _alpha, this.ppTPE);
    };
    
    this.DrawSimple = function (_ind, _x, _y, _alpha) {
        Graphics_SWFDraw(
            this.SWFDictionaryItems, this.SWFTimeline, _ind, this.xOrigin, this.yOrigin, _x, _y, 1.0, 1.0, 0.0, 0xffffffff, _alpha, this.ppTPE);
    };
	// @endif swf
};

// #############################################################################################
/// Function:<summary>
///          	Re-direct draw routines to those that draw SWFs for the sprite
///          </summary>
// #############################################################################################
yySprite.prototype.SetVectorDrawRoutines = function () {
	// @if feature("swf")
    this.Draw = function (_ind, _x, _y, _xscale, _yscale, _angle, _colour, _alpha) {    

		var shapeIndex = this.m_VectorShapeFrameIndices[_ind];		
		var shapeToDraw = this.m_VectorShapes[shapeIndex];

	    Graphics_VectorSpriteDraw(
	        this.SWFDictionaryItems, shapeToDraw, this.xOrigin, this.yOrigin, _x, _y, _xscale, _yscale, _angle, _colour, _alpha, this.ppTPE);
    };
    
    this.DrawSimple = function (_ind, _x, _y, _alpha) {

		var shapeIndex = this.m_VectorShapeFrameIndices[_ind];		
		var shapeToDraw = this.m_VectorShapes[shapeIndex];

        Graphics_VectorSpriteDraw(
            this.SWFDictionaryItems, shapeToDraw, this.xOrigin, this.yOrigin, _x, _y, 1.0, 1.0, 0.0, 0xffffffff, _alpha, this.ppTPE);
    };
	// @endif swf
};


// #############################################################################################
/// Property: <summary>
///           	Build SWF data associated with the sprite
///           </summary>
// #############################################################################################
yySprite.prototype.BuildVectorData = function (_vecIndex, _xo, _yo) {
	// @if feature("swf")
    try {
        if (g_pSpriteManager.vectorSpriteData !== undefined) {
        
            var littleEndian = true;
            var byteOffset = 0;
            var vecArrayBuffer = g_pSpriteManager.vectorSpriteData[_vecIndex];
            
            var dataView = new DataView(vecArrayBuffer);
            if (dataView !== undefined) {                        
            
				var numVectorShapes = 0;
				this.m_VectorShapeFrameIndices = [];
				this.m_VectorShapes = [];
				if (g_VectorSpriteVersion.version >= 4)
				{
					this.numb = dataView.getInt32(byteOffset, littleEndian);
					byteOffset += 4;
					
					for(var i = 0; i < this.numb; i++)
					{
						this.m_VectorShapeFrameIndices[i] = dataView.getInt32(byteOffset, littleEndian);
						byteOffset += 4;
					}

					numVectorShapes = dataView.getUint32(byteOffset, littleEndian);
					byteOffset += 4;					
				}
				else
				{
					this.numb = 1;
					numVectorShapes = 1;
					this.m_VectorShapeFrameIndices[0] = 0;
				}
			
				for(var i = 0; i < numVectorShapes; i++)
				{
					// Read in the header details                            
					var fileVersion = dataView.getUint32(byteOffset, littleEndian);
					byteOffset += 4;

					this.m_VectorShapes[i] = new yySWFShape(eDIType_Shape, 0);
					byteOffset = this.m_VectorShapes[i].BuildShapeData(dataView, byteOffset, littleEndian, null, true);                					
				}

				// Sort out any collision masks                
				byteOffset = this.SetupVectorCollisionMasks(dataView, byteOffset, littleEndian);

				if(!this.m_LoadedFromChunk)
				{
                	this.bboxmode = 0;
					this.preload = true;
				}
                
                if (!this.m_LoadedFromChunk && this.colcheck === yySprite_CollisionType.AXIS_ALIGNED_RECT) {
					if (this.m_VectorShapes.length > 0)
					{
						this.bbox.left = this.m_VectorShapes[0].minX;
						this.bbox.right = this.m_VectorShapes[0].maxX;
						this.bbox.top = this.m_VectorShapes[0].minY;
						this.bbox.bottom = this.m_VectorShapes[0].maxY;

						for(var i = 1; i < this.m_VectorShapes.length; i++)
						{
							this.bbox.left = yymin(this.bbox.left, this.m_VectorShapes[i].minX);
							this.bbox.right = yymax(this.bbox.right, this.m_VectorShapes[i].maxX);
							this.bbox.top = yymin(this.bbox.top, this.m_VectorShapes[i].minY);
							this.bbox.bottom = yymax(this.bbox.bottom, this.m_VectorShapes[i].maxY);
						}
					}

		            this.xOrigin = _xo;
		            this.yOrigin = _yo;
                }                
                // i_numb = m_SWF_Timeline->numFrames;                
                this.CalcCullRadius();                
                this.SetVectorDrawRoutines();                	
            }
        }
    }
    catch (e) {
        debug("Cannot build vector data " + e.message);
    }
	// @endif
};



// #############################################################################################
/// Property: <summary>
///           	Build skeleton data associated with the sprite
///           </summary>
// #############################################################################################
yySprite.prototype.BuildSkeletonData = function (_skeletonData) {
	// @if feature("spine")
	if (_skeletonData) {
		this.m_skeletonSprite = new yySkeletonSprite();
		//this.m_skeletonSprite.Load(skeletonData.json, skeletonData.atlas, skeletonData.width, skeletonData.height);
		this.m_skeletonSprite.Load(
			this.m_LoadedFromIncludedFiles ? '' : (this.pName + '/'),
			this.pName, _skeletonData.json, _skeletonData.atlas,
			_skeletonData.numTextures, _skeletonData.textureSizes,
            this);
	}

	// Set simple draw routines to target the skeleton sprite
	this.Draw = function (_ind, _x, _y, _xscale, _yscale, _angle, _colour, _alpha) {    	    
		this.m_skeletonSprite.Draw(_ind, _x, _y, _xscale, _yscale, _angle, _colour, _alpha);
	};
	
	this.DrawSimple = function (_ind, _x, _y, _alpha) {
		this.m_skeletonSprite.Draw(_ind, _x, _y, 1, 1, 0, 0xffffff, _alpha);
	};

	this.numb = SKELETON_FRAMECOUNT;
	// @endif spine
};

// #############################################################################################
/// Property: <summary>
///           	Loads sprite data from a Spine .json file
///           </summary>
// #############################################################################################
yySprite.prototype.LoadFromSpineAsync = function (_filename, _callback) {
	// @if feature("spine")
	var loadFileContents = function (_filename, _callback) {
		var errorMessage = 'Could not load file contents!';
		var request = new XMLHttpRequest();
		request.open('GET', CheckWorkingDirectory(_filename), true);
		request.send();
		request.onload = function () {
			if (_callback) {
				_callback((request.status == 200) ? null : errorMessage,
					request.response || request.responseText);
			}
		};
		request.onerror = function () {
			if (_callback) {
				_callback(errorMessage);
			}
		};
	};

	var getSpineTexturePages = function (_atlas) {
		var lines = _atlas.split('\n');
		
		// Array of texture page info
		var textures = [];
		// Current texture page
		var current = undefined;
		// If true then next line read is a filename
		var checkFilename = true;

		var reSize = new RegExp('^size*:\\s*(\\d+)\\s*,\\s*(\\d+)$');

		for (var i = 0; i < lines.length; ++i) {
			var line = lines[i].trim();

			if (checkFilename) {
				// Found texture name
				if (current != undefined) {
					if (current.width === undefined
						|| current.height === undefined) {
						// Size was not parsed!
						return undefined;
					}
					textures.push(current);
				}
				current = { name: line };
				checkFilename = false;
			} else {
				if (line == '') {
					// Found texture page separator
					checkFilename = true;
				} else if (current != undefined) {
					// Found texture size
					var m = line.match(reSize);
					if (m) {
						current.width = parseInt(m[1]);
						current.height = parseInt(m[2]);
					}
				}
			}
		}

		if (current != undefined) {
			if (current.width === undefined
				|| current.height === undefined) {
				// Size was not parsed!
				return undefined;
			}
			textures.push(current);
		}

		return textures;
	};

	var sprite = this;
	var atlasFilename = _filename.slice(0, -5) + '.atlas';
	var waitingForCallback = 2;
	var hasError = false;
	var atlas;
	var textures;

	var tryCallback = function (err) {
		if (hasError) {
			return;
		}
	
		if (err) {
			hasError = true;
			if (_callback) {
				_callback(err);
			}
			return;
		}

		if (--waitingForCallback == 0) {
			var skeletonData = {
				json: json,
				atlas: atlas,
				numTextures: textures.length,
				textureSizes: textures,
			};
			sprite.BuildSkeletonData(skeletonData);
			var size = sprite.GetSkeletonSpriteSize((new yySkeletonInstance(sprite.m_skeletonSprite)).m_skeleton);
			if (size instanceof Array)
			{
				sprite.width = size[0];
				sprite.height = size[1];
			}

			var bounds = sprite.GetSkeletonSpriteBounds((new yySkeletonInstance(sprite.m_skeletonSprite)).m_skeleton);
			if(bounds)
			{
				sprite.bboxmode = 1;
				sprite.colcheck = yySprite_CollisionType.AXIS_ALIGNED_RECT;

				sprite.bbox = bounds;

				sprite.bbox.top *= -1.0;
				sprite.bbox.bottom *= -1.0;

				sprite.MarkInstancesAsDirty();
			}

			// Trigger async callback
			if (_callback) {
				_callback();
			}
		}
	};

	loadFileContents(_filename, function (_err, _contents) {
		if (!_err) {
			json = _contents;
		}
		tryCallback(_err);
	});

	loadFileContents(atlasFilename, function (_err, _contents) {
		if (!_err) {
			atlas = _contents;
			textures = getSpineTexturePages(atlas);
			if (textures === undefined) {
				tryCallback('Invalid atlas format!');
				return;
			}
		}
		tryCallback(_err);
	});
	// @endif spine
};

// #############################################################################################
/// Property: <summary>
///           	Build sequence associated with the sprite
///           </summary>
// #############################################################################################
yySprite.prototype.BuildSequenceData = function (_sequenceData) {
	this.sequence = new yySequence(_sequenceData);
	
	// Update the sprite's origin with that of the sequence
	this.xOrigin = this.sequence.m_xorigin;
	this.yOrigin = this.sequence.m_yorigin;
};

// #############################################################################################
/// Property: <summary>
///           	Build nineslice data associated with the sprite
///           </summary>
// #############################################################################################
yySprite.prototype.BuildNineSliceData = function (_ninesliceData)
{
	// @if feature("nineslice")
    this.nineslicedata = new yyNineSliceData(_ninesliceData);    
	// @endif
};

// #############################################################################################
/// Function:<summary>
///          	Un-ByteRun the mask
///          </summary>
///
/// In:		<param name="_pSprite">Sprite we're working on</param>
///			<param name="_mask">Mask index</param>
///				
// #############################################################################################
function DecompressMask(_pSprite, _mask) {

/*	_pSprite = new yySprite();
	_pSprite.Masks = []
	_pSprite.Masks[0] = [];
	_pSprite.Masks[0][0] = 0x01;	// 2 copy
	_pSprite.Masks[0][1] = 0x01;
	_pSprite.Masks[0][2] = 0x02;
	_pSprite.Masks[0][3] = 0x84;	// 5 run
	_pSprite.Masks[0][4] = 0xff;
	_pSprite.Masks[0][5] = 0x84;	// 5 run
	_pSprite.Masks[0][6] = 0x00;
	_pSprite.Masks[0][7] = 0x04;	// 5 copy
	_pSprite.Masks[0][8] = 0x01;
	_pSprite.Masks[0][9] = 0x02;
	_pSprite.Masks[0][10] = 0x03;
	_pSprite.Masks[0][11] = 0x04;
	_pSprite.Masks[0][12] = 0x05;
	_mask = 0;
*/
/*	if (_pSprite.pName == "spr_backgroundshape"){
		_pSprite.pName = "spr_backgroundshape";
		while (true);
	}*/

	if (_pSprite.Masks[_mask] != null)
	{
		var m = [];
		var src = 0;
		var dest = 0;
		var d;
		while( src < _pSprite.Masks[_mask].length )
		{
			var runcopy = _pSprite.Masks[_mask][src++];

			if (runcopy & 0x80)
			{
				// if top bit set, RUN
				runcopy = (runcopy & 0x7f) + 1; 			// +1 (we never have 0)
				d = _pSprite.Masks[_mask][src++];			// get "run" value
				for (var v = 0; v < runcopy; v++){			
					m[dest++] = d;							// fill with copied byte
				}
			} 
			else
			{
				// if top bit clear, COPY	
				runcopy++; 									// +1 (we never have 0)
				for (var v = 0; v < runcopy; v++){
					m[dest++] = _pSprite.Masks[_mask][src++];
				}
			}
		}
	}
	_pSprite.colmask[_mask] = m;
}

// #############################################################################################
/// Function:<summary>
///             Create a sprite from the "storage" format.
///          </summary>
///
/// In:		 <param name="_pStore">Storage entry</param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
function    CreateSpriteFromStorage( _pStore )
{
    var pSprite = new yySprite();
    if( _pStore.pName !== undefined ) pSprite.pName = _pStore.pName;
	if( _pStore.width !== undefined ) pSprite.width = _pStore.width;							// size of the subimages
	if( _pStore.height !== undefined ) pSprite.height = _pStore.height;											
	if( _pStore.bboxLeft !== undefined ) pSprite.bbox.left = _pStore.bboxLeft;
	if( _pStore.bboxRight !== undefined ) pSprite.bbox.right = _pStore.bboxRight;
	if( _pStore.bboxTop !== undefined )  pSprite.bbox.top = _pStore.bboxTop;
	if( _pStore.bboxBottom !== undefined ) pSprite.bbox.bottom = _pStore.bboxBottom;
	if( _pStore.transparent !== undefined ) pSprite.transparent = _pStore.transparent;							    // Whether transparent
	if( _pStore.smooth !== undefined ) pSprite.smooth = _pStore.smooth;									// Whether to smooth the boundaries
	if( _pStore.preload !== undefined) pSprite.preload = _pStore.preload;								    // Whether to preload the texture
	if( _pStore.bboxMode !== undefined ) pSprite.bboxmode = _pStore.bboxMode;									// Bounding box mode (0=automatic, 1=full, 2=manual)
	if( _pStore.colCheck !== undefined ) pSprite.colcheck = _pStore.colCheck;								// whether to prepare for precise collision checking
	if( _pStore.xOrigin !== undefined ) pSprite.xOrigin = _pStore.xOrigin;								    //origin of the sprite
	if( _pStore.yOrigin !== undefined ) pSprite.yOrigin = _pStore.yOrigin;	
	
	if(_pStore.playbackspeedtype !== undefined) pSprite.playbackspeedtype = _pStore.playbackspeedtype;
	if(_pStore.playbackspeed !== undefined) pSprite.playbackspeed = _pStore.playbackspeed;
	
		
	pSprite.Masks = null;
	// @if feature("swf")
	if (_pStore.swf !== undefined) {
		pSprite.m_LoadedFromChunk = true;
	    pSprite.BuildSWFData(_pStore.swf, pSprite.xOrigin, pSprite.yOrigin);
	}

	if (_pStore.vector !== undefined) {
		pSprite.m_LoadedFromChunk = true;
	    pSprite.BuildVectorData(_pStore.vector, pSprite.xOrigin, pSprite.yOrigin);
	}
	// @endif

	if (_pStore.sequence !== undefined) {
	    pSprite.BuildSequenceData(_pStore.sequence);
	}

	// @if feature("nineslice")
	if (_pStore.nineslice !== undefined) {
	    pSprite.BuildNineSliceData(_pStore.nineslice);
	}
	// @endif
		
	if(_pStore.Masks !== undefined) pSprite.Masks = _pStore.Masks;
	    	
	pSprite.ppTPE = [];
    for(var i=_pStore.TPEntryIndex.length-1;i>=0;i--){
    	pSprite.ppTPE[i] =   _pStore.TPEntryIndex[i];       // Just use the storage data directly - it's never changed!
    }	

    if (pSprite.numb == 0)
    {
        pSprite.numb = pSprite.ppTPE.length;
    }

	// Copy actual entry, and set Crop width+height as it must be at least 1
	for(var i=0;i<pSprite.ppTPE.length;i++)
	{
	    pSprite.ppTPE[i] = Graphics_GetTextureEntry( pSprite.ppTPE[i] );
	    if (pSprite.ppTPE[i] != null) {
            if( pSprite.ppTPE[i].CropWidth==0 ) pSprite.ppTPE[i].CropWidth=1;
            if( pSprite.ppTPE[i].CropHeight==0 ) pSprite.ppTPE[i].CropHeight=1;
        } // end if
	}	

	// Do this after we've set up our TPEs
	// @if feature("spine")
	if (_pStore.skel !== undefined) {
		var skeletonData = g_pSpriteManager.SkeletonData
			? g_pSpriteManager.SkeletonData[_pStore.skel]
			: undefined;
	    pSprite.BuildSkeletonData(skeletonData);
	}
	// @endif

	pSprite.CalcCullRadius();    	

    // Expand masks
    if( pSprite.Masks )
    {
        for(var i=0;i<_pStore.Masks.length;i++)
        {
        	if (!_pStore.Decompressed) DecompressMask(pSprite, i);

            pSprite.maskcreated = true;

		}

    }
    _pStore.Decompressed = true;    
    return pSprite;
}

function SphereIsVisible(position, radius)
{
	var worldMat = g_Matrix[MATRIX_WORLD];
	var cullScale = worldMat.GetMaximumUnitScale();
	var frustum = GetViewFrustum();
	return frustum.IntersectsSphere(worldMat.TransformVec3(position), radius * cullScale);
}

function sphere_is_visible(_x,_y,_z,_r)
{
	var frustum = GetViewFrustum();
	return frustum.IntersectsSphere(new Vector3(yyGetReal(_x),yyGetReal(_y),yyGetReal(_z)), yyGetReal(_r));
}


yySprite.prototype.CreateMask = function(){

	var i = 0;
	var j = 0;
	var k = 0;

    this.colmask = [];
  // Check whether we really need a mask
  	if ( this.colcheck != yySprite_CollisionType.PRECISE )
  	{
		 return; 
	}

	if ( this.numb == 0 )
	{ return; }

	// RK :: Transitional state... if we are using tpage entries then 
	if ((this.ppTPE != null) && (this.localTPE == false)) return;

	var pSpr = this;

	// Compute the mask(s)
	var ppTPE = pSpr.ppTPE;
	pSpr.colmask = [];
	if(pSpr.sepmasks)
	{
		for (var i = 0; i < pSpr.numb; i++)
		{
			pSpr.colmask[i] = TMaskCreate(null, pSpr.ppTPE[i], 0, pSpr.bbox, MASK_PRECISE, 0);
		}
	}
	else
	{
		// If not separate masks, then OR them altogether. 
		pSpr.colmask[0] = TMaskCreate(pSpr.colmask[0], pSpr.ppTPE[0], 0, pSpr.bbox, MASK_PRECISE, 0);
	
		for (var i=1;i < pSpr.numb; i++){
			pSpr.colmask[0] = TMaskCreate(pSpr.colmask[0], pSpr.ppTPE[i], 0, pSpr.bbox, MASK_PRECISE, 0);
		}
	}
	pSpr.maskcreated = true;
};


// #############################################################################################
/// Function:<summary>
///             Get the actual sprite data.
///          </summary>
///
/// In:		 <param name="_spr_number">Sprite to get</param>
/// Out:	 <returns>
///				The sprite data or null
///			 </returns>
// #############################################################################################
yySprite.prototype.DrawSimple = function (_sub_image, _x, _y, _alpha) {
	if (this.numb <= 0) return;

    // if (g_transRoomExtentsDirty)
	// {
	// 	UpdateTransRoomExtents();
	// }

	var cullRadius  = this.cullRadius;

	if (g_IgnoreCull || SphereIsVisible(new Vector3(_x, _y, GR_Depth), cullRadius))
	{
		_sub_image = (~ ~_sub_image) % this.numb;
		if (_sub_image < 0) _sub_image = _sub_image + this.numb;
        
        // no texture data
		if (!this.ppTPE) return;
        // Make sure we're not dealing with a texture that's been downsized to fit the tpage
        var pTPE = this.ppTPE[_sub_image];
        if (!pTPE) { // no loaded? texture group etc?
			console.log("Error: Texture page for " + this.pName + " is not loaded");
			return;
		}
		
		// @if feature("nineslice")
        if ((this.nineslicedata != null) && (this.nineslicedata.enabled == true))
        {
            var col = 0xffffffff;
            this.nineslicedata.Draw(_x, _y, this.width, this.height, 0, col, 1, _sub_image, this);
        } else // ->
		// @endif nineslice
        {
            if ((pTPE.w == pTPE.CropWidth) && (pTPE.h == pTPE.CropHeight))
            {
                Graphics_TextureDrawSimple(pTPE, _x - this.xOrigin, _y - this.yOrigin, _alpha);
            }
            else
            {
                var col = 0xffffffff;
                Graphics_TextureDraw(pTPE, 0, 0, _x - this.xOrigin, _y - this.yOrigin, 1, 1, 0, col, col, col, col, 1);
            }
        }
	}
};


// #############################################################################################
/// Function:<summary>
///				Draws subimage ind of the sprite partially transparent
///          </summary>
///
/// In:		 <param name="ind"></param>
///			 <param name="x"></param>
///			 <param name="y"></param>
///			 <param name="xscale"></param>
///			 <param name="yscale"></param>
///			 <param name="angle"></param>
///			 <param name="color"></param>
///			 <param name="alpha"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.Draw = function (_ind, _x, _y, _xscale, _yscale, _angle, _colour, _alpha) {

	if (this.numb <= 0) return; // No images?

	if (this.sequence != null)
	{
		if (_ind < 0)
		{
			return;		// denotes empty space in the sequence
		}
	}

    // if (g_transRoomExtentsDirty)
	// {
	// 	UpdateTransRoomExtents();
	// }

    if (!this.ppTPE) return;

	var xcullRadius = abs(this.cullRadius * _xscale);
	var ycullRadius = abs(this.cullRadius * _yscale);

	var cullRadius;
	if (xcullRadius > ycullRadius){
		cullRadius = xcullRadius;
	}else{
		cullRadius = ycullRadius;
	}

	if (g_IgnoreCull || SphereIsVisible(new Vector3(_x, _y, GR_Depth), cullRadius))
	{
		// Index wraps..
		_ind = (~ ~_ind) % this.numb;
		if (_ind < 0) _ind += this.numb;

		_angle = fmod(_angle, 360.0);
		
		// @if feature("nineslice")
		if ((this.nineslicedata != null) && (this.nineslicedata.enabled == true))
		{		    
		    this.nineslicedata.Draw(_x, _y, this.width * _xscale, this.height * _yscale, _angle, _colour, _alpha, _ind, this);
		} else // ->
		// @endif
		{
			const pTPE = this.ppTPE[_ind];
			if (!pTPE) {
				console.log("Error: Texture group for " + this.pName + " is not loaded");
			}
			else {
				// undefined forces colour+alpha into ALL verts
				Graphics_TextureDraw(pTPE, this.xOrigin, this.yOrigin, _x, _y, _xscale, _yscale, _angle * Math.PI / 180.0, _colour, undefined, undefined, undefined, _alpha);
			}
		}
	}
};

yySprite.prototype.DrawTiled = function(_ind, _x, _y, _xscale, _yscale, _htile, _vtile, _tile_xr, _tile_yr, _tile_wr, _tile_hr, _colour, _alpha) {

	if (this.numb <= 0) {
		return;
	}

	if (this.sequence != null) {
		if (_ind < 0)
			return; // denotes empty space in the sequence
	}

	if ((this.nineslicedata != null) && this.nineslicedata.GetEnabled())
	{
		yyError("This function can't be used to draw sprites that have nine-slice drawing enabled");
	}
	else
	{
		// get current frame and round (it will be a fraction), then MOD to number of frames
		_ind = (~~_ind) % this.ppTPE.length;

		const pTPE = this.ppTPE[_ind];
		if (!pTPE) {
			console.log("Error: Texture page for " + this.pName + " is not loaded");
		}
		else {
			Graphics_TextureDrawTiled(pTPE, this.xOrigin, this.yOrigin, _x, _y, _xscale, _yscale, _htile, _vtile, _tile_xr, _tile_yr, _tile_wr, _tile_hr, _colour, _alpha);
		}
	}
};

yySprite.prototype.GetSkeletonSlotsAtPoint = function(_inst, _x, _y, _list)
{
	// @if feature("spine")
    if ((this.m_skeletonSprite === undefined) || (this.m_skeletonSprite === null))
        return;     // not a Spine sprite
    var xscale = _inst.image_xscale;
    var yscale = _inst.image_yscale;

    var x = _inst.x;
    var y = _inst.y;
    var ind = Math.floor(_inst.image_index);

    if (this.numb > 0)
    {
        ind = (~ ~ind) % this.numb;
    }
    if (ind < 0) ind += this.numb;

    var angle = _inst.image_angle;

    this.m_skeletonSprite.GetSlotsAtWorldPos(_inst, undefined, undefined, ind, x, y, xscale, yscale, angle, _x, _y, _list);
	// @endif spine
};

// #############################################################################################
/// Function:<summary>
///             Get the actual sprite data.
///          </summary>
///
/// In:		 <param name="_spr_number">Sprite to get</param>
/// Out:	 <returns>
///				The sprite data or null
///			 </returns>
// #############################################################################################
// @if function("draw_sprite_pos")
yySprite.prototype.Sprite_DrawSimplePos = function (_sub_image, _x1, _y1, _x2, _y2, _x3, _y3, _x4, _y4, _alpha) {
	if (this.numb <= 0) return;

	_sub_image = (~ ~_sub_image) % this.numb;
	if (_sub_image < 0) _sub_image = _sub_image + this.numb;

	if (!this.ppTPE) return;
	Graphics_TextureDrawPos(this.ppTPE[_sub_image], _x1, _y1, _x2, _y2, _x3, _y3, _x4, _y4, _alpha);
};
// @endif



// The sprite origin to use when sampling the collision mask at the given scale. ColMaskSet works in units of the sprite scale, so a
// nine-slice that maps its origin through the slices (legacy nine-slice origin option off) gives the drawn-space origin converted back by the scale.
// Otherwise it is just the origin. Port of CSprite::GetColMaskOrigin in the C++ runner.
yySprite.prototype.GetColMaskOrigin = function (_scaleX, _scaleY)
{
    var out = { x: this.xOrigin, y: this.yOrigin };

    // @if feature("nineslice")
    if ((this.nineslicedata != null) && this.nineslicedata.GetEnabled() && !g_Legacy_NineSlice_Origin)
    {
        var absScaleX = Math.abs(_scaleX);
        var absScaleY = Math.abs(_scaleY);

        if ((absScaleX > 0.0) && (absScaleY > 0.0))
        {
            out.x = this.nineslicedata.GetScaledOriginX(this.xOrigin, this.width, this.width * absScaleX) / absScaleX;
            out.y = this.nineslicedata.GetScaledOriginY(this.yOrigin, this.height, this.height * absScaleY) / absScaleY;
        }
    }
    // @endif nineslice

    return out;
};

yySprite.prototype.ColMaskSet=function(u,v,pMaskBase, _scaleX, _scaleY, _floorInput)
{

	if(pMaskBase !==null && pMaskBase !== undefined)
	{
		if ((this.nineslicedata != null) && (this.nineslicedata.GetEnabled()))
		{
			var temp_u = u;
			var temp_v = v;

			if (_scaleX < 0.0)
				_scaleX = -_scaleX;

			if (_scaleY < 0.0)
				_scaleY = -_scaleY;

			// We need to compare i_bbox to the nine slice parameters to work out the relationship between the u/v coords and the collision mask bits
			// Work out the nine slice coordinates in collision mask space (TODO: precalculate as much as possible)
			var sliceLeftWidth = this.nineslicedata.GetLeft();			
			var sliceRightWidth = this.nineslicedata.GetRight();
			var sliceTopHeight = this.nineslicedata.GetTop();
			var sliceBottomHeight = this.nineslicedata.GetBottom();
			var sliceMidWidth = (this.width - sliceRightWidth) - sliceLeftWidth;
			var sliceMidHeight = (this.height - sliceBottomHeight) - sliceTopHeight;
			var scaledSliceLeftWidth = sliceLeftWidth / _scaleX;
			var scaledSliceRightWidth = sliceRightWidth / _scaleX;
			var scaledSliceTopHeight = sliceTopHeight / _scaleY;
			var scaledSliceBottomHeight = sliceBottomHeight / _scaleY;
			var scaledSliceMidWidth = (this.width - scaledSliceRightWidth) - scaledSliceLeftWidth;
			var scaledSliceMidHeight = (this.height - scaledSliceBottomHeight) - scaledSliceTopHeight;
		
			// u and v are relative to the top left of the sprite, *not* the bounding box

			// First classify which of the nine sections the sample point is in
			var sliceX = -1;
			var sliceY = -1;

			if (temp_u < scaledSliceLeftWidth)
			{
				sliceX = 0;
			}
			else if (temp_u >= (this.width - scaledSliceRightWidth))
			{
				sliceX = 2;
			}
			else
			{
				sliceX = 1;
			}

			if (temp_v < scaledSliceTopHeight)
			{
				sliceY = 0;
			}
			else if (temp_v >= (this.height - scaledSliceBottomHeight))
			{
				sliceY = 2;
			}
			else
			{
				sliceY = 1;
			}

			// Get slice and tile mode
			var slice = -1;
			switch (sliceY)
			{
				case 0:
					switch (sliceX)
					{
						case 1: slice = NINESLICE_TOP; break;
					}
					break;
				case 1:
					switch (sliceX)
					{
						case 0: slice = NINESLICE_LEFT; break;
						case 1: slice = NINESLICE_CENTRE; break;
						case 2: slice = NINESLICE_RIGHT; break;
					}
					break;
				case 2:
					switch (sliceX)
					{
						case 1: slice = NINESLICE_BOTTOM; break;
					}
					break;
			}
			
			var tileMode = -1;
			if (slice != -1)
			{
				tileMode = this.nineslicedata.GetTilemode(slice);
			}

			if (tileMode == NINESLICE_TILE_HIDE)
				return false;						// slice is hidden
			
			if (sliceX == 0)
			{
				temp_u *= _scaleX;
			}
			else if (sliceX == 2)
			{
				if (scaledSliceMidWidth < 0.0)
				{
					// This means that the right segment would be overlapping the left, but we don't allow that so correct for it
					temp_u = this.width - (((this.width - temp_u) - scaledSliceMidWidth) * _scaleX);
				}
				else
				{
					temp_u = this.width - ((this.width - temp_u) * _scaleX);
				}
			}
			else
			{				
				if (tileMode == NINESLICE_TILE_STRETCH)
				{			
					var ratio = 0.0;
					if (scaledSliceMidWidth > 0.0)
						ratio = (temp_u - scaledSliceLeftWidth) / scaledSliceMidWidth;

					temp_u = sliceLeftWidth + (sliceMidWidth * ratio);
				}
				else
				{		
					temp_u = (temp_u - scaledSliceLeftWidth) * _scaleX;

					// If scaling down, all tile modes give the same result
					// So we only need to handle the scaling-up case
					if (_scaleX > 1.0)
					{						
						var iterWidth = sliceMidWidth;
						var repeat = ~~(temp_u / iterWidth);

						if (repeat > 0)
						{
							if (tileMode == NINESLICE_TILE_BLANKREPEAT)
								return false;	// only the first iteration is valid						

							if (tileMode == NINESLICE_TILE_REPEAT)
							{
								temp_u -= (repeat * iterWidth);
							}
							else if (tileMode == NINESLICE_TILE_MIRROR)
							{
								temp_u -= (repeat * iterWidth);
								if (repeat & 1)
								{
									temp_u = iterWidth - temp_u;
								}
							}							
						}
					}

					temp_u += sliceLeftWidth;
				}
			}

			if (sliceY == 0)
			{
				temp_v *= _scaleY;
			}
			else if (sliceY == 2)
			{
				if (scaledSliceMidHeight < 0.0)
				{
					temp_v = this.height - (((this.height - temp_v) - scaledSliceMidHeight) * _scaleY);
				}
				else
				{
					temp_v = this.height - ((this.height - temp_v) * _scaleY);
				}
			}
			else
			{
				if (tileMode == NINESLICE_TILE_STRETCH)
				{
					var ratio = 0.0;
					if (scaledSliceMidHeight > 0.0)
						ratio = (temp_v - scaledSliceTopHeight) / scaledSliceMidHeight;
					temp_v = sliceTopHeight + (sliceMidHeight * ratio);
				}
				else
				{
					temp_v = (temp_v - scaledSliceTopHeight) * _scaleY;

					// If scaling down, all tile modes give the same result
					// So we only need to handle the scaling-up case
					if (_scaleY > 1.0)
					{
						var iterHeight = sliceMidHeight;
						var repeat = ~~(temp_v / iterHeight);

						if (repeat > 0)
						{
							if (tileMode == NINESLICE_TILE_BLANKREPEAT)
								return false;	// only the first iteration is valid						

							if (tileMode == NINESLICE_TILE_REPEAT)
							{
								temp_v -= (repeat * iterHeight);
							}
							else if (tileMode == NINESLICE_TILE_MIRROR)
							{
								temp_v -= (repeat * iterHeight);
								if (repeat & 1)
								{
									temp_v = iterHeight - temp_v;
								}
							}							
						}
					}

					temp_v += sliceTopHeight;
				}
			}

			u = temp_u;
			v = temp_v;			
		}

		var int_u;
		var int_v;

		if ((_floorInput !== undefined) && (_floorInput == true))
		{
			int_u = Math.floor(u);
			int_v = Math.floor(v);
		}
		else
		{
			int_u = ~~u;
			int_v = ~~v;
		}

		if ((int_u < this.bbox.left) || (int_u > this.bbox.right)) return false;
		if ((int_v < this.bbox.top) || (int_v > this.bbox.bottom)) return false;


		int_u -= this.bbox.left;
		int_v -= this.bbox.top;

		var bwidth = this.bbox.right - this.bbox.left + 1;
		var mwidth = (bwidth + 7) >> 3;
		var ouroff = int_u >> 3;

		var mask = pMaskBase[int_v * mwidth + ouroff];

		var ourbit = 7 - (int_u & 7);

		if (mask & (1 << ourbit))
		{
			return true;
		}
		else
			return false;		
	}

	return true;
};

yySprite.prototype.CollisionTilemapLine= function (bb2,xl,yl,xr,yr)
{
	if ((xr - xl == 0) && (yr - yl == 0))
	{

		if ((xl < bb2[0].x) || (xl >= bb2[1].x)) return false;
		if ((yr < bb2[0].y) || (yr >= bb2[2].y)) return false;

		return true;
	}

	if (abs(xr - xl) >= abs(yr - yl))
	{

		var sx = ~~yymax(bb2[0].x, xl);
		//therefore proportion along line is 
		var prop = (sx - xl) / (xr - xl);
		//therefore starty is
		var sy = yl + prop * (yr - yl);
		var ex = ~~yymin(bb2[1].x, xr);
		var dy = (yl - yr) / (xl - xr);
		for (var i = sx; i <= ex; i++, sy += dy)
		{
			if ((sx < bb2[0].x) || (sx >= bb2[1].x)) continue;
			if ((sy < bb2[0].y) || (sy >= bb2[2].y)) continue;
	
			return true;
		}
	}
	else
	{
		// make sure line runs from top to bottom
		if (yr < yl)
		{
			var val = yr; yr = yl; yl = val;
			val = xr; xr = xl; xl = val;
		}

		var sy = ~~yymax(bb2[0].y, yl);
		//therefore proportion along line is 
		var prop = (sy - yl) / (yr - yl);
		//therefore startx is
		var sx = xl + prop * (xr - xl);

		var ey = ~~yymin(bb2[2].y, yr);

		var dx = (xr - xl) / (yr - yl);

		for (var i = sy; i <= ey; i++, sx += dx)
		{
			if ((sx < bb2[0].x) || (sx >= bb2[1].x)) continue;
			if ((sy < bb2[0].y) || (sy >= bb2[2].y)) continue;

			return true;
		}
	}

	return false;

};

yySprite.prototype.CollisionTilemapEllipse= function (bb2,xl,yl,xr,yr)
{
	var l = yymax(xl, bb2[0].x);

	l = ~~(Math.floor(l) + 0.5);

	var r = ~~yymin(xr, bb2[2].x);
	var t = yymax(yl, bb2[0].y);

	t = ~~(Math.floor(t) + 0.5);
	var b = ~~yymin(yr, bb2[2].y);


	var mx = ((xl+xr) / 2);
	var my = ((yl+yr) / 2);
	var ww = ((xr - xl) / 2);
	var hh = ((yr - yl) / 2);

	for (var i = l; i <= r; i++)
	{
		for (var j = t; j <= b; j++)
		{
			if (Sqr((i - mx) / ww) + Sqr((j - my) / hh) > 1) 
				continue;   // outside ellipse

			return true;
		}
	}
	return false;
};

yySprite.prototype.PreciseCollisionTilemapRect= function ( tMaskData, bb2, t_ibbox,  xl,  yl,  xr, yr)
{

	var l = yymax(xl, bb2[0].x);

	l = ~~(Math.floor(l) + 0.5);

	var r = ~~yymin(xr, bb2[2].x);
	var t = yymax(yl, bb2[0].y);

	t = ~~(Math.floor(t) + 0.5);
	var b = ~~yymin(yr, bb2[2].y);

	var sleftedge = t_ibbox[0].u;
	var stopedge = t_ibbox[0].v;


	var tuscalex = (t_ibbox[1].u - t_ibbox[0].u) / (bb2[1].x - bb2[0].x);
	var tuscaley = (t_ibbox[3].u - t_ibbox[0].u) / (bb2[3].y - bb2[0].y);

	var tvscalex = (t_ibbox[1].v - t_ibbox[0].v) / (bb2[1].x - bb2[0].x);
	var tvscaley = (t_ibbox[3].v - t_ibbox[0].v) / (bb2[3].y - bb2[0].y);

	var _sleftedge = yymin(t_ibbox[0].u, yymin(t_ibbox[1].u, t_ibbox[2].u));// sleftedge;
	var _srightedge = yymax(t_ibbox[0].u, yymax(t_ibbox[1].u, t_ibbox[2].u));
	var _stopedge = yymin(t_ibbox[0].v, yymin(t_ibbox[1].v, t_ibbox[2].v));
	var  _sbottomedge = yymax(t_ibbox[0].v, yymax(t_ibbox[1].v, t_ibbox[2].v));

	for (var i = l; i < r; i += 1.0)
	{
		var u2 = (((i)-bb2[0].x) * tuscalex + sleftedge) + (((t)-bb2[0].y) * tuscaley);
		var v2 = (((t)-bb2[0].y) * tvscaley + stopedge) + (((i)-bb2[0].x) * tvscalex);

		for (var j = t; j < b; j += 1.0, v2 += tvscaley, u2 += tuscaley)
		{
			if (tMaskData != null)
			{
				if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
				if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

				if (!this.ColMaskSet(u2, v2, tMaskData, 1.0, 1.0))
					continue;

			}
			return true;
		}
	}

	return false;

};

yySprite.prototype.PreciseCollisionTilemapLine= function ( tMaskData, bb2, t_ibbox,  xl,  yl,  xr, yr)
{


	var sleftedge = t_ibbox[0].u;
	var stopedge = t_ibbox[0].v;


	var tuscalex = (t_ibbox[1].u - t_ibbox[0].u) / (bb2[1].x - bb2[0].x);
	var tuscaley = (t_ibbox[3].u - t_ibbox[0].u) / (bb2[3].y - bb2[0].y);

	var tvscalex = (t_ibbox[1].v - t_ibbox[0].v) / (bb2[1].x - bb2[0].x);
	var tvscaley = (t_ibbox[3].v - t_ibbox[0].v) / (bb2[3].y - bb2[0].y);

	var _sleftedge = yymin(t_ibbox[0].u, yymin(t_ibbox[1].u, t_ibbox[2].u));// sleftedge;
	var _srightedge = yymax(t_ibbox[0].u, yymax(t_ibbox[1].u, t_ibbox[2].u));
	var _stopedge = yymin(t_ibbox[0].v, yymin(t_ibbox[1].v, t_ibbox[2].v));
	var  _sbottomedge = yymax(t_ibbox[0].v, yymax(t_ibbox[1].v, t_ibbox[2].v));

	if ((xr - xl == 0) && (yr - yl == 0))
	{
		var u2 = (((xr)-bb2[0].x) * tuscalex + sleftedge) + (((yr)-bb2[0].y) * tuscaley);
		var v2 = (((yr)-bb2[0].y) * tvscaley + stopedge) + (((xr)-bb2[0].x) * tvscalex);
		if ((v2 < _stopedge) || (v2 >= _sbottomedge)) return false;
		if ((u2 < _sleftedge) || (u2 >= _srightedge)) return false;

		if (this.ColMaskSet(u2, v2, tMaskData, 1.0, 1.0))
			return true;

		return false;
	}

	// Check shallow
	if (abs(xr - xl) >= abs(yr - yl))
	{

		var sx =~~yymax(bb2[0].x, xl);
		//therefore proportion along line is 
		var prop = (sx - xl) / (xr - xl);
		//therefore starty is
		var sy = yl + prop * (yr - yl);

		var ex = ~~yymin(bb2[1].x, xr);
		var dy =  (yl - yr)/ (xl - xr) ;
		for (var i = sx; i <=ex ; i++, sy += dy)
		{
			
			var u2 = (((i)-bb2[0].x) * tuscalex + sleftedge) + (((sy)-bb2[0].y) * tuscaley);
			var v2 = (((sy)-bb2[0].y) * tvscaley + stopedge) + (((i)-bb2[0].x) * tvscalex);

			if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
			if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

			if (this.ColMaskSet(u2, v2, tMaskData, 1.0, 1.0))
				return true;		
		}
	}
	else
	{
		// make sure line runs from top to bottom
		if (yr < yl)
		{
			var val = yr; yr = yl; yl = val;
			val = xr; xr = xl; xl = val;
		}


		var sy = ~~yymax(bb2[0].y, yl);
		//therefore proportion along line is 
		var prop = (sy - yl) / (yr - yl);
		//therefore startx is
		var sx = xl + prop * (xr - xl);

		var ey = ~~yymin(bb2[2].y, yr);

		var dx = (xr - xl) / (yr - yl);

		for (var i = sy; i <= ey; i++, sx += dx)
		{
			
			var u2 = (((sx)-bb2[0].x) * tuscalex + sleftedge) + (((i)-bb2[0].y) * tuscaley);
			var v2 = (((i)-bb2[0].y) * tvscaley + stopedge) + (((sx)-bb2[0].x) * tvscalex);

			if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
			if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

			if (this.ColMaskSet(u2, v2, tMaskData, 1.0, 1.0))
				return true;
		}

	}

	return false;

};

yySprite.prototype.PreciseCollisionTilemapEllipse= function ( tMaskData, bb2, t_ibbox,  xl,  yl,  xr, yr)
{
	var l = yymax(xl, bb2[0].x);

	l = ~~(Math.floor(l) + 0.5);

	var r = ~~yymin(xr, bb2[2].x);
	var t = yymax(yl, bb2[0].y);

	t = ~~(Math.floor(t) + 0.5);
	var b = ~~yymin(yr, bb2[2].y);

	var sleftedge = t_ibbox[0].u;
	var stopedge = t_ibbox[0].v;


	var tuscalex = (t_ibbox[1].u - t_ibbox[0].u) / (bb2[1].x - bb2[0].x);
	var tuscaley = (t_ibbox[3].u - t_ibbox[0].u) / (bb2[3].y - bb2[0].y);

	var tvscalex = (t_ibbox[1].v - t_ibbox[0].v) / (bb2[1].x - bb2[0].x);
	var tvscaley = (t_ibbox[3].v - t_ibbox[0].v) / (bb2[3].y - bb2[0].y);

	var _sleftedge = yymin(t_ibbox[0].u, yymin(t_ibbox[1].u, t_ibbox[2].u));// sleftedge;
	var _srightedge = yymax(t_ibbox[0].u, yymax(t_ibbox[1].u, t_ibbox[2].u));
	var _stopedge = yymin(t_ibbox[0].v, yymin(t_ibbox[1].v, t_ibbox[2].v));
	var  _sbottomedge = yymax(t_ibbox[0].v, yymax(t_ibbox[1].v, t_ibbox[2].v));

	var mx = ((xl+xr) / 2);
	var my = ((yl+yr) / 2);
	var ww = ((xr - xl) / 2);
	var hh = ((yr - yl) / 2);

	
	for (var i = l; i <= r; i++)
	{
		var u2 = (((i)-bb2[0].x) * tuscalex + sleftedge) + (((t)-bb2[0].y) * tuscaley);
		var v2 = (((t)-bb2[0].y) * tvscaley + stopedge) + (((i)-bb2[0].x) * tvscalex);

		for (var j = t; j <= b; j++, v2 += tvscaley, u2 += tuscaley)
		{
			if (Sqr((i - mx) / ww) + Sqr((j - my) / hh) > 1) continue;   // outside ellipse

			if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
			if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

			if (this.ColMaskSet(u2, v2, tMaskData, 1.0, 1.0))
				return true;


		}
	}
	return false;

};

yySprite.prototype.PreciseCollisionTilemap = function (img1, bb1, _x1, _y1, scale1x, scale1y, angle1, bb2, t_ibbox,tMaskData,spr) {


	// Compute overlapping bounding box
	var l = yymax(bb1.left, bb2[0].x);

	l = Math.floor(l) + 0.5;

	var r = yymin(bb1.right, bb2[2].x);
	var t = yymax(bb1.top, bb2[0].y);

	t = Math.floor(t) + 0.5;
	var b = yymin(bb1.bottom, bb2[2].y);


	var leftedge = this.bbox.left;
	var rightedge = this.bbox.right + 1.0;
	var topedge = this.bbox.top;
	var bottomedge = this.bbox.bottom + 1.0;

	if ((this.nineslicedata != null) && (this.nineslicedata.GetEnabled()))
	{
		leftedge = 0;
		rightedge = this.width;
		topedge = 0;
		bottomedge = this.height;
	}


	if (this.colcheck === yySprite.PRECISE)
	{
	    //If you have precise collisions you can't have collisions outside the texture - you can only do that with rectangle collisions where it is permissible to have i_bbox.left<0 etc
	    if (leftedge < 0) 
	        leftedge = 0;
	    if (rightedge > this.width)
	        rightedge = this.width;

	    if (topedge < 0)
	        topedge = 0;
	    if (bottomedge > this.height)
	        bottomedge = this.height;

	}
	var hasrot1 = false;

	if (angle1 > g_GMLMathEpsilon || angle1 < -g_GMLMathEpsilon)
		hasrot1 = true;

	var sleftedge = t_ibbox[0].u;
	var stopedge = t_ibbox[0].v;

	var orig_scale1x = scale1x;
	var orig_scale1y = scale1y;
	var origin1 = this.GetColMaskOrigin(orig_scale1x, orig_scale1y);

	scale1x = 1.0 / scale1x;
	scale1y = 1.0 / scale1y;

	var tuscalex = (t_ibbox[1].u - t_ibbox[0].u) / (bb2[1].x - bb2[0].x);
	var tuscaley = (t_ibbox[3].u - t_ibbox[0].u) / (bb2[3].y - bb2[0].y);

	var tvscalex = (t_ibbox[1].v - t_ibbox[0].v) / (bb2[1].x - bb2[0].x);
	var tvscaley = (t_ibbox[3].v - t_ibbox[0].v) / (bb2[3].y - bb2[0].y);

	var maskdata = null;
	var maskdata2 = null;

	maskdata = this.colmask[img1];//GetMaskData(img1);
	maskdata2 = tMaskData;

	var _sleftedge = yymin(t_ibbox[0].u, yymin(t_ibbox[1].u, t_ibbox[2].u));// sleftedge;
	var _srightedge = yymax(t_ibbox[0].u, yymax(t_ibbox[1].u, t_ibbox[2].u));
	var _stopedge = yymin(t_ibbox[0].v, yymin(t_ibbox[1].v, t_ibbox[2].v));
	var  _sbottomedge = yymax(t_ibbox[0].v, yymax(t_ibbox[1].v, t_ibbox[2].v));
	var ourwidth = this.GetWidth();

	if (!hasrot1 )
	{

		var du1 = scale1x;
		var du2 = tuscalex;
		var u1 = ((l - _x1) * scale1x + origin1.x);
		
		for (var i = l; i < r; i += 1.0, u1 += du1)
		{
			var u2 = (((i) - bb2[0].x) * tuscalex + sleftedge) + (((t) - bb2[0].y) * tuscaley);
			var v2 = (((t) - bb2[0].y) * tvscaley + stopedge) + (((i) - bb2[0].x) * tvscalex);

			if ((u1 < leftedge) || (u1 >= rightedge)) continue;

			var u1i = ~~u1;
			
			for (var j = t; j < b; j += 1.0, v2 += tvscaley, u2 += tuscaley)
			{
				if (maskdata != null)
				{
					var v1 = ((j - _y1) * scale1y + origin1.y);

					if ((v1 < topedge) || (v1 >= bottomedge)) continue;
					if (!this.ColMaskSet(u1, v1, maskdata, orig_scale1x, orig_scale1y))
						continue;
				}

				if (maskdata2 != null)
				{
					if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
					if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

					if (!spr.ColMaskSet(u2, v2, maskdata2, 1.0, 1.0))
						continue;

				}
				return true;
			}
		}
	}
	else
	{
		var ss1, cc1,  u1,  v1;

		// "Do Everything" case - rotation AND scaling!
		if (hasrot1)
		{
			ss1 = Math.sin(-angle1 * Pi / 180.0);
			cc1 = Math.cos(-angle1 * Pi / 180.0);
		}



		for (var i = l; i < r; i += 1.0)
		{
			
			var u2 = (((i) - bb2[0].x) * tuscalex + sleftedge) + (((t) - bb2[0].y) * tuscaley);
			var v2 = (((t) - bb2[0].y) * tvscaley + stopedge) + (((i) - bb2[0].x) * tvscalex);
			

			for (var j = t; j < b; j += 1.0, v2 += tvscaley, u2 += tuscaley)
			{

				u1 = ((cc1 * (i - _x1) + ss1 * (j - _y1)) * scale1x + origin1.x);
				if ((u1 < leftedge) || (u1 >= rightedge)) continue;
				v1 = ((cc1 * (j - _y1) - ss1 * (i - _x1)) * scale1y + origin1.y);
				

				if ((v1 < topedge) || (v1 >= bottomedge)) continue;
				if (maskdata != null)
				{
					if (!this.ColMaskSet(u1, v1, maskdata, orig_scale1x, orig_scale1y))
						continue;
				}

				if (maskdata2 != null)
				{
					if ((v2 < _stopedge) || (v2 >= _sbottomedge)) continue;
					if ((u2 < _sleftedge) || (u2 >= _srightedge)) continue;

					if (!spr.ColMaskSet(u2, v2, maskdata2, 1.0, 1.0))
						continue;

				}
				return true;
			}
		}
	}

	return false;
};
// #############################################################################################
/// Function:<summary>
///				Returns whether img1 of the sprite at position (x1,y1), scaled with scalex,scaley 
///				and rotated over angle intersects the point
///          </summary>
///
/// In:		 <param name="img1"></param>
///			 <param name="bb1"></param>
///			 <param name="x1"></param>
///			 <param name="y1"></param>
///			 <param name="scalex"></param>
///			 <param name="scaley"></param>
///			 <param name="angle"></param>
///			 <param name="x"></param>
///			 <param name="y"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.PreciseCollisionPoint = function (_img1, _bb1, _x1, _y1, _scalex, _scaley, _angle, _x, _y) {
	var xx, yy;

	if (!this.maskcreated) return true;             // When no mask it is always true
	if (this.numb <= 0) return false;
	_img1 = _img1 % this.colmask.length;
	if (_img1 < 0) _img1 = _img1 + this.colmask.length;
    
	_x1 -= 0.5; //offset as native runner
	_y1 -= 0.5;
	var colOrigin = this.GetColMaskOrigin(_scalex, _scaley);

	if (Math.abs(_angle) < 0.0001)
	{
		xx = (_x - _x1) / _scalex + colOrigin.x;
		yy = (_y - _y1) / _scaley + colOrigin.y;
	}
	else
	{
		var ss = Math.sin(-_angle * Math.PI / 180.0);
		var cc = Math.cos(-_angle * Math.PI / 180.0);
		xx = (cc * (_x - _x1) + ss * (_y - _y1)) / _scalex + colOrigin.x;
		yy = (cc * (_y - _y1) - ss * (_x - _x1)) / _scaley + colOrigin.y;
	}

	return this.ColMaskSet(xx,  yy,this.colmask[_img1], _scalex, _scaley, true);
};


// #############################################################################################
/// Function:<summary>
///				Returns whether img1 of the sprite at position (x1,y1), scaled with scale intersects the rectangle
///          </summary>
///
/// In:		 <param name="img1"></param>
///			 <param name="bb1"></param>
///			 <param name="x1"></param>
///			 <param name="y1"></param>
///			 <param name="scalex"></param>
///			 <param name="scaley"></param>
///			 <param name="angle"></param>
///			 <param name="rr"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.PreciseCollisionRectangle = function (_img1, _bb1, _x1, _y1, _scalex, _scaley, _angle, _rr) {
	if (!this.maskcreated) return true; 		// When no mask it is always true


	// Correct the subimage
	if (this.numb <= 0) return false;
	_img1 = _img1 % this.colmask.length;
	if (_img1 < 0) { _img1 = _img1 + this.colmask.length; }


	// Compute overlapping bounding box
	var l = yymax(_bb1.left, _rr.left);
	var r = yymin(_bb1.right, _rr.right);
	var t = yymax(_bb1.top, _rr.top);
	var b = yymin(_bb1.bottom, _rr.bottom);

	_x1 -= 0.5;  //offset as native runner
	_y1 -= 0.5;
	var colOrigin = this.GetColMaskOrigin(_scalex, _scaley);

	if ((_scalex == 1) && (_scaley == 1) && (Math.abs(_angle) < 0.0001))
	{
		// Case without scaling
		for (var i = l; i <= r; i++)
		{
			for (var j = t; j <= b; j++)
			{
				var xx = i - _x1 + colOrigin.x;
				var yy = j - _y1 + colOrigin.y;
				if ((xx < 0) || (xx >= this.width)) continue;
				if ((yy < 0) || (yy >= this.height)) continue;
				if(this.ColMaskSet(xx,  yy,this.colmask[_img1], 1.0, 1.0))
					return true;
				
			}
		}
	}
	else
	{
		// Case with scaling and or rotating
		var ss = Math.sin(-_angle * Pi / 180.0);
		var cc = Math.cos(-_angle * Pi / 180.0);		
		var onescalex = 1.0 / _scalex;
		var onescaley = 1.0 / _scaley;
		for (var i = l; i <= r; i++)
		{
			for (var j = t; j <= b; j++)
			{
				var xx = (cc * (i - _x1) + ss * (j - _y1)) * onescalex + colOrigin.x;
				var yy = (cc * (j - _y1) - ss * (i - _x1)) * onescaley + colOrigin.y;
				if ((xx < 0) || (xx >= this.width)) continue;
				if ((yy < 0) || (yy >= this.height)) continue;
				if(this.ColMaskSet(xx,  yy,this.colmask[_img1], _scalex, _scaley, true))
					return true;

			}
		}
	}

	return false;
};


// #############################################################################################
/// Function:<summary>
/// Returns whether img1 of the sprite at position (x1,y1), scaled with scale
/// intersects the ellipse
///          </summary>
///
/// In:		 <param name="img1"></param>
///			 <param name="bb1"></param>
///			 <param name="x1"></param>
///			 <param name="y1"></param>
///			 <param name="scalex"></param>
///			 <param name="scaley"></param>
///			 <param name="angle"></param>
///			 <param name="rr"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.PreciseCollisionEllipse = function (_img1, _bb1, _x1, _y1, _scalex, _scaley, _angle, _rr) {
	var i, j;
	if (!this.maskcreated) return true; 		// When no mask it is always true

	// Correct the subimage
	if (this.numb <= 0) return false;
	_img1 = _img1 % this.colmask.length;
	if (_img1 < 0) _img1 = _img1 + this.colmask.length;


	// Compute overlapping bounding box
	var l = yymax(_bb1.left, _rr.left);
	var r = yymin(_bb1.right, _rr.right);
	var t = yymax(_bb1.top, _rr.top);
	var b = yymin(_bb1.bottom, _rr.bottom);

	var mx = ((_rr.right + _rr.left) / 2);
	var my = ((_rr.bottom + _rr.top) / 2);
	var ww = 1.0 / ((_rr.right - _rr.left) / 2);
	var hh = 1.0 / ((_rr.bottom - _rr.top) / 2);
	var colOrigin = this.GetColMaskOrigin(_scalex, _scaley);


    var tmp;
	if ((_scalex == 1) && (_scaley == 1) && (Math.abs(_angle) < 0.0001))
	{
		// Case without scaling
		for (i = l; i <= r; i++)
		{
			tmp = (i - mx) * ww;
			var sqrxx = tmp*tmp;//Sqr((i - mx) * ww);
			var xx = i - _x1 + colOrigin.x;
			if ((xx < 0) || (xx >= this.width)) continue;

			for (j = t; j <= b; j++)
			{
				tmp = (j - my) * hh;
				//if (sqrxx + Sqr((j - my) * hh) > 1) continue;   // outside ellipse
				if (sqrxx + (tmp*tmp) > 1) continue;   // outside ellipse

				var yy = j - _y1 + colOrigin.y;
				if ((yy < 0) || (yy >= this.height)) continue;

				if(this.ColMaskSet(xx,  yy,this.colmask[_img1], 1.0, 1.0))
					return true;

			}
		}
	}
	else
	{
		// Case with scaling
		var ss = Math.sin(-_angle * Math.PI / 180.0);
		var cc = Math.cos(-_angle * Math.PI / 180.0);		
		var onescalex = 1.0 / _scalex;
		var onescaley = 1.0 / _scaley;

		for (i = l; i <= r; i++)
		{
			// common loop terms.
			var ix1 = (i - _x1);
			var cc_i_x1 = cc * ix1;
			var ss_i_x1 = ss * ix1;
			var tmp = (i - mx) * ww;
			var sq1 = tmp*tmp;//Sqr((i - mx) * ww);

			for (j = t; j <= b; j++)
			{
				var jmy = (j - my) * hh;
				if ((sq1 + (jmy * jmy)) > 1) continue;   // outside ellipse

				var j_y1 = j - _y1;
				var xx = ((cc_i_x1 + ss * j_y1) * onescalex) + colOrigin.x;
				if ((xx < 0) || (xx >= this.width)) continue;

				var yy = ((cc * j_y1 - ss_i_x1) * onescaley) + colOrigin.y;
				if ((yy < 0) || (yy >= this.height)) continue;


				if(this.ColMaskSet(xx,  yy,this.colmask[_img1], _scalex, _scaley))
					return true;
			}
		}
	}

	return false;
};


// #############################################################################################
/// Function:<summary>
///				Returns whether img1 of the sprite at position (x1,y1), scaled with scale1
///				intersects the second sprite inside the bounding boxes
///          </summary>
///
/// In:		 <param name="_img1"></param>
///			 <param name="_bb1"></param>
///			 <param name="_x1"></param>
///			 <param name="_y1"></param>
///			 <param name="_scale1x"></param>
///			 <param name="_scale1y"></param>
///			 <param name="_angle1"></param>
///			 <param name="_spr"></param>
///			 <param name="_img2"></param>
///			 <param name="_bb2"></param>
///			 <param name="_x2"></param>
///			 <param name="_y2"></param>
///			 <param name="_scale2x"></param>
///			 <param name="_scale2y"></param>
///			 <param name="_angle2"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.PreciseCollision = function (_img1, _bb1, _x1, _y1, _scale1x, _scale1y, _angle1, _pSpr, _img2, _bb2, _x2, _y2, _scale2x, _scale2y, _angle2) {
	// Some easy cases
	if (_pSpr == null) return false;

	// Correct the subimage
	if (this.numb <= 0) return false;
	if (_pSpr.numb <= 0) return false;

	if (this.colmask.length > 0) _img1 = _img1 % this.colmask.length; //DCL added if()
	if (_img1 < 0) { _img1 = _img1 + this.colmask.length; ; }
	if (_pSpr.colmask.length > 0) _img2 = _img2 % _pSpr.colmask.length; //DCL added if()
	if (_img2 < 0) { _img2 = _img2 + _pSpr.colmask.length; }

	var orig_scale1x = _scale1x; 
	var orig_scale1y = _scale1y; 
	var orig_scale2x = _scale2x; 
	var orig_scale2y = _scale2y; 

	var origin1 = this.GetColMaskOrigin(orig_scale1x, orig_scale1y);
	var origin2 = _pSpr.GetColMaskOrigin(orig_scale2x, orig_scale2y);

	_scale1x = 1.0 / _scale1x;
	_scale1y = 1.0 / _scale1y;
	_scale2x = 1.0 / _scale2x;
	_scale2y = 1.0 / _scale2y;

	// Compute overlapping bounding box
	var l = yymax(_bb1.left, _bb2.left);

	l = Math.floor(l) + 0.5;

	var r = yymin(_bb1.right, _bb2.right);
	var t = yymax(_bb1.top, _bb2.top);

	t = Math.floor(t) + 0.5;
	var b = yymin(_bb1.bottom, _bb2.bottom);


	var leftedge = this.bbox.left;
	var rightedge = this.bbox.right + 1.0;
	var topedge = this.bbox.top;
	var bottomedge = this.bbox.bottom + 1.0;

	if ((this.nineslicedata != null) && (this.nineslicedata.GetEnabled()))
	{
		leftedge = 0;
		rightedge = this.width;
		topedge = 0;
		bottomedge = this.height;
	}


	if (this.colcheck === yySprite.PRECISE)
	{
	    //If you have precise collisions you can't have collisions outside the texture - you can only do that with rectangle collisions where it is permissible to have i_bbox.left<0 etc
	    if (leftedge < 0) 
	        leftedge = 0;
	    if (rightedge > this.width)
	        rightedge = this.width;

	    if (topedge < 0)
	        topedge = 0;
	    if (bottomedge > this.height)
	        bottomedge = this.height;

	}
	var sleftedge = _pSpr.bbox.left;
	var srightedge = _pSpr.bbox.right+1.0;
	var stopedge = _pSpr.bbox.top;
	var sbottomedge = _pSpr.bbox.bottom + 1.0;

	if ((_pSpr.nineslicedata != null) && (_pSpr.nineslicedata.GetEnabled()))
	{
		sleftedge = 0;
		srightedge = _pSpr.width;
		stopedge = 0;
		sbottomedge = _pSpr.height;
	}

	var spr = _pSpr;
	if (spr.colcheck === yySprite.PRECISE)
	{
	    if (sleftedge < 0)
	        sleftedge = 0;
	    if (srightedge > spr.width)
	        srightedge = spr.width;

	    if (stopedge < 0)
	        stopedge = 0;
	    if (sbottomedge > spr.height)
	        sbottomedge = spr.height;
	}

	var hasrot1 = false; 
	var hasrot2 = false;

	if (_angle1 > g_GMLMathEpsilon || _angle1 < -g_GMLMathEpsilon)
	    hasrot1 = true;
	if (_angle2 > g_GMLMathEpsilon || _angle2 < -g_GMLMathEpsilon)
	    hasrot2 = true;

	
	if ( !hasrot1 && !hasrot2 )
	{
       

	    var du1 = _scale1x;
	    var du2 = _scale2x;
	    var u1 = ((l- _x1) * _scale1x + origin1.x);
	    var u2 = ((l - _x2) * _scale2x + origin2.x);
	    for (var i = l ; i < r; i += 1.0, u1 += du1, u2 += du2)
	    {
			
	        if ((u1 < leftedge) || (u1 >= rightedge)) continue;

			
	        if ((u2 < sleftedge) || (u2 >= srightedge)) continue;

	        var u1i = ~~u1 ;
	        var u2i = ~~u2 ;
			
			
	        for (var j = t ; j < b; j += 1.0)
	        {	
	            if (this.colcheck === yySprite_CollisionType.PRECISE)
	            {

	                var v1 = ((j - _y1) * _scale1y + origin1.y);

	                if ((v1 < topedge) || (v1 >= bottomedge)) continue;

					if (this.maskcreated)
						if(!this.ColMaskSet(u1,  v1,this.colmask[_img1], orig_scale1x, orig_scale1y))
							continue;

	            }
				
	            if (spr.colcheck === yySprite_CollisionType.PRECISE)
	            {
	                var v2 = ((j - _y2) * _scale2y + origin2.y);


	                if ((v2 < stopedge) || (v2 >= sbottomedge)) continue;
	                if (spr.maskcreated) {
						if(!spr.ColMaskSet(u2,  v2,spr.colmask[_img2], orig_scale2x, orig_scale2y))
							continue;
	                }
	            }
	            return true;
	        }
	    }
	}
	else
	{
	    var ss1, cc1, ss2, cc2,u1,u2,v1,v2;

	    // "Do Everything" case - rotation AND scaling!
	    if (hasrot1)
	    {
	        ss1 = Math.sin(-_angle1 * Pi / 180.0);
	        cc1 = Math.cos(-_angle1 * Pi / 180.0);
	    }
	    if (hasrot2)
	    {
	        ss2 = Math.sin(-_angle2 * Pi / 180.0);
	        cc2 = Math.cos(-_angle2 * Pi / 180.0);
	    }


	    for (var i = l ; i < r; i += 1.0)
	    {
	        if (!hasrot1)
	        {
	            u1 = ((i - _x1) * _scale1x + origin1.x);
	            if ((u1 < leftedge) || (u1 >= rightedge)) continue;
	        }

	        if (!hasrot2)
	        {
	            u2 = ((i - _x2) * _scale2x + origin2.x);
	            if ((u2 < sleftedge) || (u2 >= srightedge)) continue;
	        }

	        for (var j = t ; j < b; j += 1.0)
	        {
	            if (hasrot1)
	            {
	                u1 = ((cc1 * (i - _x1) + ss1 * (j - _y1)) * _scale1x + origin1.x);
	                if ((u1 < leftedge) || (u1 >= rightedge)) continue;
	                v1 = ((cc1 * (j - _y1) - ss1 * (i - _x1)) * _scale1y + origin1.y);
	            }
	            else
	            {
	                v1 = ((j - _y1) * _scale1y + origin1.y);
	            }

	            if ((v1 < topedge) || (v1 >= bottomedge)) continue;
	            if (this.colcheck === yySprite_CollisionType.PRECISE)
	            {
	                if (this.maskcreated) 
	                {
						if(!this.ColMaskSet(u1,  v1,this.colmask[_img1], orig_scale1x, orig_scale1y))
							continue;
	                }
	            }

	            if (hasrot2)
	            {
	                u2 = ((cc2 * (i - _x2) + ss2 * (j - _y2)) * _scale2x + origin2.x);
	                if ((u2 < sleftedge) || (u2 >= srightedge)) continue;
	                v2 = ((cc2 * (j - _y2) - ss2 * (i - _x2)) * _scale2y + origin2.y);
	            }
	            else
	            {
	                v2 = ((j - _y2) * _scale2y + origin2.y);
	            }

				
	            if ((v2 <stopedge) || (v2 >= sbottomedge)) continue;
	            if (spr.colcheck === yySprite_CollisionType.PRECISE)
	            {
	                if (spr.maskcreated) 
	                {
						if(!spr.ColMaskSet(u2,  v2,spr.colmask[_img2], orig_scale2x, orig_scale2y))
							continue;
	                }
	            }
	            return true;
	        }
	    }
	}

	return false;
};


yySprite.prototype.OrigPreciseCollision = function (_img1, _bb1, _x1, _y1, _scale1x, _scale1y, _angle1, _pSpr, _img2, _bb2, _x2, _y2, _scale2x, _scale2y, _angle2) {
    // Some easy cases
    if (_pSpr == null) return false;

    // Correct the subimage
    if (this.numb <= 0) return false;
    if (_pSpr.numb <= 0) return false;

    if (this.colmask.length > 0) _img1 = _img1 % this.colmask.length; //DCL added if()
    if (_img1 < 0) { _img1 = _img1 + this.colmask.length;; }
    if (_pSpr.colmask.length > 0) _img2 = _img2 % _pSpr.colmask.length; //DCL added if()
    if (_img2 < 0) { _img2 = _img2 + _pSpr.colmask.length; }

	var orig_scale1x = _scale1x; 
	var orig_scale1y = _scale1y; 
	var orig_scale2x = _scale2x; 
	var orig_scale2y = _scale2y; 

	var origin1 = this.GetColMaskOrigin(orig_scale1x, orig_scale1y);
	var origin2 = _pSpr.GetColMaskOrigin(orig_scale2x, orig_scale2y);

    _scale1x = 1.0 / _scale1x;
    _scale1y = 1.0 / _scale1y;
    _scale2x = 1.0 / _scale2x;
    _scale2y = 1.0 / _scale2y;

    // Compute overlapping bounding box
    var l = yymax(_bb1.left, _bb2.left);
    var r = yymin(_bb1.right, _bb2.right);
    var t = yymax(_bb1.top, _bb2.top);
    var b = yymin(_bb1.bottom, _bb2.bottom);

    // No rotation or scaling.
    if ((_scale1x == 1) && (_scale2x == 1) && (_scale1y == 1) && (_scale2y == 1) && (_angle1 == 0) && (_angle2 == 0)) {
        for (var i = l; i <= r; i++) {
            for (var j = t; j <= b; j++) {
                var xx = i - _x1 + origin1.x;
                var yy = j - _y1 + origin1.y;
                if ((xx < 0) || (xx >= this.width)) continue;
                if ((yy < 0) || (yy >= this.height)) continue;
                if (this.maskcreated) {
					if(!this.ColMaskSet(xx,  yy,this.colmask[_img1], 1.0, 1.0))
						continue;
                }
                xx = i - _x2 + origin2.x;
                yy = j - _y2 + origin2.y;
                if ((xx < 0) || (xx >= _pSpr.width)) continue;
                if ((yy < 0) || (yy >= _pSpr.height)) continue;
                if (_pSpr.maskcreated) {
                    
					if(!_pSpr.ColMaskSet(xx,  yy,_pSpr.colmask[_img2], 1.0, 1.0))
						continue;
                }
                return true;
            }
        }
    }
        // Scaling but no rotation
    else if ((_angle1 == 0) && (_angle2 == 0)) {
        for (var i = l; i <= r; i++) {
            for (var j = t; j <= b; j++) {
                var xx = ((i - _x1) * _scale1x + origin1.x);
                var yy = ((j - _y1) * _scale1y + origin1.y);
                if ((xx < 0) || (xx >= this.width)) continue;
                if ((yy < 0) || (yy >= this.height)) continue;
                if (this.maskcreated) {

					if(!this.ColMaskSet(xx,  yy,this.colmask[_img1], orig_scale1x, orig_scale1y, true))
						continue;
                }
                xx = ((i - _x2) * _scale2x + origin2.x);
                yy = ((j - _y2) * _scale2y + origin2.y);
                if ((xx < 0) || (xx >= _pSpr.width)) continue;
                if ((yy < 0) || (yy >= _pSpr.height)) continue;
                if (_pSpr.maskcreated) {
					if(!_pSpr.ColMaskSet(xx,  yy,_pSpr.colmask[_img2], orig_scale2x, orig_scale2y, true))
						continue;
                }
                return true;
            }
        }
    }
    else {
        // "Do Everything" case - rotation AND scaling!
        //	    	_angle1 = _angle1 % 360;
        //	    	_angle2 = _angle2 % 360;
        var ss1 = Math.sin(-_angle1 * Pi / 180);
        var cc1 = Math.cos(-_angle1 * Pi / 180);
        var ss2 = Math.sin(-_angle2 * Pi / 180);
        var cc2 = Math.cos(-_angle2 * Pi / 180);

        for (var i = l; i <= r; i++) {
            for (var j = t; j <= b; j++) {
                var xx = ((cc1 * (i - _x1) + ss1 * (j - _y1)) * _scale1x + origin1.x);
                var yy = ((cc1 * (j - _y1) - ss1 * (i - _x1)) * _scale1y + origin1.y);
                if ((xx < 0) || (xx >= this.width)) continue;
                if ((yy < 0) || (yy >= this.height)) continue;

                if (this.maskcreated) {
					if(!this.ColMaskSet(xx,  yy,this.colmask[_img1], orig_scale1x, orig_scale1y, true))
						continue;
                }

                xx = ((cc2 * (i - _x2) + ss2 * (j - _y2)) * _scale2x + origin2.x);
                yy = ((cc2 * (j - _y2) - ss2 * (i - _x2)) * _scale2y + origin2.y);
                if ((xx < 0) || (xx >= _pSpr.width)) continue;
                if ((yy < 0) || (yy >= _pSpr.height)) continue;

                if (_pSpr.maskcreated) {
					if(!_pSpr.ColMaskSet(xx,  yy,_pSpr.colmask[_img2], orig_scale2x, orig_scale2y, true))
						continue;
                }
                return true;
            }
        }
    }

    return false;
};

// #############################################################################################
/// Function:<summary>
///				Returns whether img1 of the sprite at position (x1,y1), scaled with scale intersects the line segment
///          </summary>
///
/// In:		 <param name="img1"></param>
///			 <param name="bb1"></param>
///			 <param name="x1"></param>
///			 <param name="y1"></param>
///			 <param name="scalex"></param>
///			 <param name="scaley"></param>
///			 <param name="angle"></param>
///			 <param name="xl"></param>
///			 <param name="yl"></param>
///			 <param name="xr"></param>
///			 <param name="yr"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.PreciseCollisionLine = function (_img1, _bb1, _x1, _y1, _scalex, _scaley, _angle, _xl, _yl, _xr, _yr) {

	if (!this.maskcreated)
	{
		return true; 		// When no mask it is always true
	}

	// Correct the subimage
	if (this.numb <= 0)
	{
		return false;
	}
	_img1 = _img1 % this.colmask.length;
	if (_img1 < 0)
	{
		_img1 = _img1 + this.colmask.length;
	}


	// Vertical or horizontal or pixel
	if ((_xl == _xr) || (_yl == _yr))
	{
		var rc = new YYRECT();
		rc.left = _xl;
		rc.top = yymin(_yl, _yr);
		rc.right = _xr;
		rc.bottom = yymax(_yl, _yr);

		return this.PreciseCollisionRectangle(_img1, _bb1, _x1, _y1, _scalex, _scaley, _angle, rc);
	}

	var ss = Math.sin(-_angle * Math.PI / 180.0);
	var cc = Math.cos(-_angle * Math.PI / 180.0);
	var colOrigin = this.GetColMaskOrigin(_scalex, _scaley);

	_x1 -= 0.5; //offset as native runner
	_y1 -= 0.5;

	// Check shallow
	if (Math.abs(_xr - _xl) >= Math.abs(_yr - _yl))
	{
		// make sure line runs from left to right
		if (_xr < _xl)
		{
			var val = _xr;
			_xr = _xl;
			_xl = val;

			val = _yr;
			_yr = _yl;
			_yl = val;
		}

		var dd = (_yr - _yl) / (_xr - _xl);
		// now check the relevant pixels

		for (var i = yymax(_bb1.left, _xl); i <= yymin(_bb1.right, _xr); i++)
		{
			var xx = (cc * (i - _x1) + ss * (_yl + (i - _xl) * dd - _y1)) / _scalex + colOrigin.x;
			var yy = (cc * (_yl + (i - _xl) * dd - _y1) - ss * (i - _x1)) / _scaley + colOrigin.y;


			if(this.ColMaskSet(xx,  yy,this.colmask[_img1], _scalex, _scaley, true))
				return true;
		}
	}
	else
	{
		// make sure line runs from top to bottom
		if (_yr < _yl)
		{
			var val = _yr;
			_yr = _yl;
			_yl = val;

			val = _xr;
			_xr = _xl;
			_xl = val;
		}
		var dd = (_xr - _xl) / (_yr - _yl);

		// now check the relevant pixels
		for (var i = yymax(_bb1.top, _yl); i <= yymin(_bb1.bottom, _yr); i++)
		{
			var xx = (cc * (_xl + (i - _yl) * dd - _x1) + ss * (i - _y1)) / _scalex + colOrigin.x;
			var yy = (cc * (i - _y1) - ss * (_xl + (i - _yl) * dd - _x1)) / _scaley + colOrigin.y;

			if(this.ColMaskSet(xx,  yy,this.colmask[_img1], _scalex, _scaley, true))
				return true;
		}
	}

	return false;
};

// #############################################################################################
/// Function:<summary>
///				Returns the texture page entry for the given index (if it exists)
///          </summary>
///
/// In:		 <param name="ind"></param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySprite.prototype.GetTPE = function(_ind) {

    if (this.numb <= 0) { 
        return null;
    }
	_ind = _ind % this.numb;

	if (_ind < 0) { 
	    _ind = _ind + this.numb;
	}
	
	if (this.ppTPE) {
	    return this.ppTPE[_ind];
	}
	return null;
};

yySprite.prototype.MarkInstancesAsDirty = function()
{
	var self = this; /* 'this' gets reset to 'window' inside process_instances... */

	var process_instances = function(list)
	{
		var pool = list.pool;
		for (var i = 0; i < pool.length; i++) {
			var pInst = pool[i];

			var pInstCollisionSprite;
			if (pInst.mask_index >= 0) {
				pInstCollisionSprite = g_pSpriteManager.Get(pInst.mask_index);
			}
			else{
				pInstCollisionSprite = g_pSpriteManager.Get(pInst.sprite_index);
			}

			if(pInstCollisionSprite === self) {
				pInst.bbox_dirty = true;
			}
		}
	};

	process_instances(g_RunRoom.m_Active);
	process_instances(g_RunRoom.m_Deactive);
};

// #############################################################################################
/// Function:<summary>
///             
///          </summary>
///
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
/** @constructor */
function    yySpriteManager()
{
    this.Sprites = [];
}



// #############################################################################################
/// Function:<summary>
///             Add a texture to the "pool"
///          </summary>
///
/// In:		 <param name="_name">Name+path of texture to load</param>
/// Out:	 <returns>
///				
///			 </returns>
// #############################################################################################
yySpriteManager.prototype.AddSprite = function (_pSprite) {
	var n = this.Sprites.length;
	this.Sprites[n] = _pSprite;
	return n;
};


// #############################################################################################
/// Function:<summary>
///             Get the number of sub-images in the selected sprite.
///          </summary>
///
/// In:		 <param name="_spr_number">Sprite to get the sub-image count of</param>
/// Out:	 <returns>
///				The number of sub-images, or 1 if not found
///			 </returns>
// #############################################################################################
yySpriteManager.prototype.GetImageCount = function (_spr_number) {
	var sprite = this.Sprites[_spr_number];
	if (!sprite) return null;
	// @if feature("swf")
	if ((sprite.SWFTimeline !== null) && (sprite.SWFTimeline !== undefined)) {
	    return sprite.SWFTimeline.numFrames;
	}
	else if (sprite.m_VectorShapeFrameIndices !== null)
	{
		return sprite.numb;
	}
	// @endif
	return sprite.ppTPE.length;
};


// #############################################################################################
/// Function:<summary>
///             Get the actual sprite data.
///          </summary>
///
/// In:		 <param name="_spr_number">Sprite to get</param>
/// Out:	 <returns>
///				The sprite data or null
///			 </returns>
// #############################################################################################
yySpriteManager.prototype.Get = function (_spr_number) {
    if (Number.isNaN(_spr_number)) return null;
	if (_spr_number < 0 || _spr_number >= this.Sprites.length) return null;
	return this.Sprites[_spr_number];
};


yySpriteManager.prototype.Sprite_Find = function(_name)
{
	for(var i = 0; i < this.Sprites.length; i++)
	{
		if((this.Sprites[i] != null) && (this.Sprites[i] != undefined) && (this.Sprites[i].pName == _name))
		{
			return i;
		}
	}
	return -1;
};

// #############################################################################################
/// Function:<summary>
///             Retrieves an array of all sprite asset IDs.
///          </summary>
///
/// Out:	 <returns>
///				An array of all sprite asset IDs.
///			 </returns>
// #############################################################################################
yySpriteManager.prototype.List = function () {
	var ids = [];
	for (var i = 0; i < this.Sprites.length; ++i)
	{
		if (this.Sprites[i])
		{
			ids.push(i);
		}
	}
	return ids;
};

// #############################################################################################
/// Function:<summary>
///          	Delete a sprite from the list
///          </summary>
///
/// In:		<param name="_id">sprite to delete</param>
///				
// #############################################################################################
yySpriteManager.prototype.Delete = function(_id) {
	var res = false;
	var pSprite = this.Sprites[_id];
	if (pSprite != undefined) {
		var flush = true;
		for (var i = 0; i < pSprite.ppTPE.length; i++) {
			var pTPE = pSprite.ppTPE[i];
			if (!pTPE || !pTPE.texture) continue;
			var pTexture = pTPE.texture;

			if ((g_pGMFile.Options.WebGL) && (g_pGMFile.Options.WebGL != 0))
			{

				if (!pTexture || !pTexture.webgl_textureid) continue;
				if (flush) {
					g_webGL.FlushAll();
					flush = false;
				}
				
				// Update state manager here 
				g_webGL.RSMan.ClearTexture(pTexture.webgl_textureid); 

				g_webGL.DeleteTexture(pTexture.webgl_textureid.Texture);
				pTexture.webgl_textureid = null;
			}
			else
			{
				if(pTPE.tp>=0 && pTPE.tp<g_Textures.length)
				{
					g_Textures[pTPE.tp]=null;
					pTPE.tp = -1;
				}
					 
			}
		}
		this.Sprites[_id] = undefined;
		res = true;
	}
	return res;
};


// #############################################################################################
/// Function:<summary>
///          	Parse the loaded SWF data
///             SWFs only supported for WebGL where we're expecting Uint8Arrays to exist, on IE it'll take exception
///          </summary>
// #############################################################################################
yySpriteManager.prototype.SWFLoad = function (_data) {
	// @if feature("swf")
    try {
        // header consists of:
        // "rswf";
        // major.minor.version;
        // header size; (to offset to the start of the swf data
        // number of swfs;
        // size of each swf;                  
        var dataview = {
            data: new Uint8Array(_data),
            offset: 0
        };            
        function nextString (_dataview) {
            var separator = ";";
            var str = "";
            while (dataview.offset < _dataview.data.byteLength) {                    
                if (_dataview.data[dataview.offset] === separator.charCodeAt(0)) {
                    dataview.offset++;
                    break;
                }
                str = str + String.fromCharCode(_dataview.data[dataview.offset]);                    
                dataview.offset++;
            }
            return str;
        };
               
        var type = nextString(dataview);
        if (type == "rswf") {            
            
            // Make sure the SWF loading code knows what version it's dealing with
            var version = nextString(dataview),            
                versionInfo = version.split('.', 3);
                
            g_SWFVersion.major = parseInt(versionInfo[0]);
            g_SWFVersion.minor = parseInt(versionInfo[1]);
            g_SWFVersion.version = parseInt(versionInfo[2]);
            
            var headerSize = parseInt(nextString(dataview)),
                spriteCount = parseInt(nextString(dataview));

            // Get the version code, header size and sprite count
            this.swfSpriteData = [];

            // Extract each SWF            
            var dataOffset = headerSize;
            for (var i = 0; i < spriteCount; i++) {
                                               
                var swfSize = parseInt(nextString(dataview));
                this.swfSpriteData[i] = _data.slice(dataOffset, dataOffset + swfSize);                
                dataOffset += swfSize;
            }
        }
    }
    catch (e) {
        debug("Cannot parse SWF data " + e.message);        
    }
	// @endif swf
};

// #############################################################################################
/// Function:<summary>
///          	Parse the loaded SWF data
///             SWFs only supported for WebGL where we're expecting Uint8Arrays to exist, on IE it'll take exception
///          </summary>
// #############################################################################################
yySpriteManager.prototype.VecLoad = function (_data) {
	// @if feature("swf")
    try {
        // header consists of:
        // "rvec";
        // major.minor.version;
        // header size; (to offset to the start of the vector sprite data
        // number of vector sprites;
        // size of each vector sprite;                  
        var dataview = {
            data: new Uint8Array(_data),
            offset: 0
        };            
        function nextString (_dataview) {
            var separator = ";";
            var str = "";
            while (dataview.offset < _dataview.data.byteLength) {                    
                if (_dataview.data[dataview.offset] === separator.charCodeAt(0)) {
                    dataview.offset++;
                    break;
                }
                str = str + String.fromCharCode(_dataview.data[dataview.offset]);                    
                dataview.offset++;
            }
            return str;
        };
               
        var type = nextString(dataview);
        if (type == "rvec") {            
            
            // Make sure the vector sprite loading code knows what version it's dealing with
            var version = nextString(dataview),            
                versionInfo = version.split('.', 3);
                
            g_VectorSpriteVersion.major = parseInt(versionInfo[0]);
            g_VectorSpriteVersion.minor = parseInt(versionInfo[1]);
            g_VectorSpriteVersion.version = parseInt(versionInfo[2]);
            
            var headerSize = parseInt(nextString(dataview)),
                spriteCount = parseInt(nextString(dataview));

            // Get the version code, header size and sprite count
            this.vectorSpriteData = [];

            // Extract each chunk of vector data            
            var dataOffset = headerSize;
            for (var i = 0; i < spriteCount; i++) {
                                               
                var vecSize = parseInt(nextString(dataview));
                this.vectorSpriteData[i] = _data.slice(dataOffset, dataOffset + vecSize);                
                dataOffset += vecSize;
            }
        }
    }
    catch (e) {
        debug("Cannot parse vector sprite data " + e.message);        
    }
	// @endif swf
};


// #############################################################################################
/// Function:<summary>
///          	Parse the loaded Skeleton data
///          </summary>
// #############################################################################################
yySpriteManager.prototype.SkeletonLoad = function (_spineText) {
	// @if feature("spine")
    function multiply_uint32(a, b) {
        var ah = (a >> 16) & 0xffff, al = a & 0xffff;
        var bh = (b >> 16) & 0xffff, bl = b & 0xffff;
        var high = ((ah * bl) + (al * bh)) & 0xffff;
        return ((high << 16) >>> 0) + (al * bl);
    };
    
    function spine_decode(_data) {
    
        var mod = Math.pow(2, 32);
        var decode = 6*7;
        var decodedData = "";
        for (var j = 0; j < _data.length; j++) {
        
            decodedData += String.fromCharCode((_data.charCodeAt(j) - (decode & 0xff)) & 0xff);
            decode = multiply_uint32(decode, (decode + 1) % mod) % mod;
        }
        return decodedData;
    };
    
    this.SkeletonData = [];

    try {
        // header consists of:
        // "skel";
        // major.minor.version; 
        // offset to the start of the spine data;
        // number of spine chunks;
        // size of each spine chunk;
        var splitArray = _spineText.split(';', 4);
        if (splitArray[0] == "skel") {

            var version = splitArray[1];                        
            var dataOffset = parseInt(splitArray[2]);
            var spineCount = parseInt(splitArray[3]);            
            
            var spineDataIndex = 4 + spineCount;
            splitArray = _spineText.split(';', spineDataIndex);

            // Get the version code, header size and sprite count
            for (var i = 0; i < spineCount; i++) {
            
                var spineDataSize = parseInt(splitArray[4 + i]);
            
                // Read out the data relating to this specific spine instance
                var spineData = _spineText.substr(dataOffset, spineDataSize);
                
                // Split into the header and the combined json and atlas data
                var spineSplit = spineData.split(';', 2);
                
                // Untie reading the data from specific indices
                var ind = 0;
                
                var jsonSize = parseInt(spineSplit[ind++]);
                var numTextures = parseInt(spineSplit[ind++]);                                
                var textureSizes = [];
                spineSplit = spineData.split(';', numTextures * 2 + 3);
                for (var t = 0; t < numTextures; t++)
                {
                    var texSize = new Object();
                    texSize.width = parseInt(spineSplit[ind++]);
                    texSize.height = parseInt(spineSplit[ind++]);
                    textureSizes[t] = texSize;                    
                }
                var jsonEncoded = spineSplit[ind].substr(0, jsonSize);
                var atlasEncoded = spineSplit[ind].substr(jsonSize, spineSplit[ind].length - jsonSize);

                // Store for later use when loading sprites
                this.SkeletonData.push({
                    json: spine_decode(base64_decode_unicode(jsonEncoded)),
                    atlas: spine_decode(base64_decode_unicode(atlasEncoded)),
                    numTextures: numTextures,
                    textureSizes: textureSizes                    
                });
                /*
                // Split into the header and the combined json and atlas data
                var spineSplit = spineData.split(';', 4);
                
                // Untie reading the data from specific indices
                var ind = 0;

                var jsonSize = parseInt(spineSplit[ind++]);
                var atlasWidth = parseInt(spineSplit[ind++]);
                var atlasHeight = parseInt(spineSplit[ind++]);
                
                var jsonEncoded = spineSplit[ind].substr(0, jsonSize);
                var atlasEncoded = spineSplit[ind].substr(jsonSize, spineSplit[ind].length - jsonSize);
                
                // Store for later use when loading sprites
                this.SkeletonData.push({
                    json: spine_decode(base64_decode_unicode(jsonEncoded)),
                    atlas: spine_decode(base64_decode_unicode(atlasEncoded)),
                    width: atlasWidth,
                    height: atlasHeight
                });*/
                
                dataOffset += spineDataSize;
            }
        }
    }
    catch (e) {
        debug("Cannot parse Spine data " + e.message);        
    }
	// @endif spine
};
// @endif sprites
