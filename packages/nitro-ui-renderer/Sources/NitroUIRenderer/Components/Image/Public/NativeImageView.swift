//
//  NativeImageView.swift
//  Pods
//
//  Created by Marc Rousavy on 25.07.25.
//

public import UIKit

/**
 * A protocol that represents a native image view.
 * `HybridImageViewSpec` inherits this protocol so every image view exposes its `UIImageView`.
 *
 * If you want to use other Image Views with Image Loaders,
 * make sure your native view class conforms to this protocol.
 */
public protocol NativeImageView: View where ViewType == UIImageView {}
