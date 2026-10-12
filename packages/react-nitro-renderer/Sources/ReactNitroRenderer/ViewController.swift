//
//  ViewController.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public import UIKit

public protocol ViewController {
  associatedtype ViewControllerType: UIViewController
  var viewController: ViewControllerType { get }
}
